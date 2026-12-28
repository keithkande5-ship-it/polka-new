import { createServerFn } from "@tanstack/react-start";
import type { Json } from "@/integrations/supabase/types";

interface SyncInput {
  marketId: string;
}

interface SocialConfig {
  platform?: string;
  metric?: string;
  sourceUrl?: string;
  target?: number;
}

interface ClaimResult {
  status: string;
  social?: SocialConfig;
  error?: string;
}

/** Server handler: claims lock, calls YouTube/Apify, and completes database snapshot */
export const syncSocialMarket = createServerFn({ method: "POST" })
  .validator((d: SyncInput) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Claim rate-limited sync lock from Postgres
    const { data: claimRaw, error: claimErr } = await supabaseAdmin.rpc("claim_social_metric_sync", {
      p_market_id: data.marketId,
    });

    if (claimErr || !claimRaw) {
      return { status: "error", error: claimErr?.message ?? "Claim failed" };
    }

      const isGranted =
      claimRaw === "granted" ||
      (typeof claimRaw === "object" && (claimRaw as any)?.status === "claimed");

    if (!isGranted) {
      const status = typeof claimRaw === "string" ? claimRaw : (claimRaw as any)?.status || "busy";
      return { status };
    }

    let social = typeof claimRaw === "object" ? (claimRaw as any)?.social : null;
    if (!social) {
      const { data: mData } = await supabaseAdmin
        .from("markets")
        .select("social")
        .eq("id", data.marketId)
        .single();
      social = (mData as any)?.social;
    }

    const platform = String(social?.platform ?? "").toLowerCase();
    const metric = String(social?.metric ?? "").toLowerCase();
    const sourceUrl = String(social?.sourceUrl ?? "");
    const target = Number(social?.target ?? 0);


    let fetchedMetric: number | null = null;

       try {
      if (platform === "youtube") {
        const apiKey = process.env["YOUTUBE_API_KEY"];
        if (!apiKey) throw new Error("YOUTUBE_API_KEY missing");

        if (metric === "views" || metric === "likes") {
          const videoMatch = sourceUrl.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
          if (!videoMatch?.[1]) throw new Error("Invalid YouTube video URL");

          const res = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${videoMatch[1]}&key=${apiKey}`
          );
          if (!res.ok) throw new Error(`YouTube API returned HTTP ${res.status}`);

          const json = (await res.json()) as { items?: Array<{ statistics: Record<string, string> }> };
          const stats = json.items?.[0]?.statistics;
          if (stats) {
            fetchedMetric = metric === "views" ? Number(stats["viewCount"] || 0) : Number(stats["likeCount"] || 0);
          }
        } else {
          const handleMatch = sourceUrl.match(/@([a-zA-Z0-9_.-]+)/);
          const url = handleMatch?.[1]
            ? `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(handleMatch[1])}&key=${apiKey}`
            : `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(sourceUrl.split("/").pop() || "")}&key=${apiKey}`;

          const res = await fetch(url);
          if (!res.ok) throw new Error(`YouTube API returned HTTP ${res.status}`);

          const json = (await res.json()) as { items?: Array<{ statistics: Record<string, string> }> };
          const stats = json.items?.[0]?.statistics;
          if (stats) {
            fetchedMetric = metric === "subscribers" ? Number(stats["subscriberCount"] || 0) : Number(stats["viewCount"] || 0);
          }
        }
      } else if (["tiktok", "x", "instagram"].includes(platform)) {
        const apifyToken = process.env["APIFY_API_TOKEN"];
        if (!apifyToken) throw new Error("APIFY_API_TOKEN missing");

        const username = sourceUrl.replace(/\/$/, "").split("/").pop()?.replace(/^@/, "") ?? "";
        if (username) {
          const actorId =
            platform === "tiktok"
              ? "clockworks~free-tiktok-scraper"
              : platform === "instagram"
              ? "apify~instagram-profile-scraper"
              : "quacker~twitter-user-scraper";

          const res = await fetch(`https://api.apify.com/v2/acts/${actorId}/runs?token=${apifyToken}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ usernames: [username], profiles: [username] }),
          });

          if (!res.ok) throw new Error(`Apify run failed with HTTP ${res.status}`);

          const run = (await res.json()) as { data?: { defaultDatasetId?: string } };
          const datasetId = run.data?.defaultDatasetId;
          if (datasetId) {
            await new Promise((r) => setTimeout(r, 6000));
            const itemsRes = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?token=${apifyToken}&limit=1`);
            if (itemsRes.ok) {
              const items = (await itemsRes.json()) as Array<Record<string, unknown>>;
              const first = items[0];
              if (first) {
                fetchedMetric =
                  Number(first["followersCount"] ?? first["followers"] ?? first["postsCount"] ?? first["likesCount"] ?? 0) || null;
              }
            }
          }
        }
      }
    } catch (err: any) {
      const sanitizedError = String(err?.message || "provider_fetch_failed").replace(/key=[^&]+/i, "key=REDACTED");
      await supabaseAdmin.rpc("complete_social_metric_sync", {
        p_market_id: data.marketId,
        p_metric_value: null as any,
        p_probability_yes: null as any,
        p_error_code: sanitizedError.slice(0, 100),
      });
      return { status: "provider_error", error: sanitizedError };
    }

    if (fetchedMetric === null || !Number.isFinite(fetchedMetric)) {
      await supabaseAdmin.rpc("complete_social_metric_sync", {
        p_market_id: data.marketId,
        p_metric_value: null as any,
        p_probability_yes: null as any,
        p_error_code: "metric_parse_failed",
      });
      return { status: "fetch_failed" };
    }

    // Compute implied probability
    const ratio = target > 0 ? fetchedMetric / target : 0.5;
    const probYes = ratio >= 1 ? 0.98 : Math.max(0.05, Math.min(0.95, Math.round(ratio * 100) / 100));

    // Save snapshot & update outcomes
    const { data: complete, error: completeErr } = await supabaseAdmin.rpc("complete_social_metric_sync", {
      p_market_id: data.marketId,
      p_metric_value: fetchedMetric,
      p_probability_yes: probYes,
    });

    if (completeErr) {
      return { status: "error", error: completeErr.message };
    }

        return (complete as unknown as Json) ?? { status: "updated", metric: fetchedMetric, probYes };
  });

function extractYouTubeVideoId(url: string): string | null {
  const m = url.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
  return m?.[1] ?? null;
}

function extractSocialHandle(url: string): string {
  return url.replace(/\/$/, "").split("/").pop()?.replace(/^@/, "").toLowerCase() ?? "";
}

function pickApifyMetric(item: Record<string, unknown>, metric: string): number | null {
  const authorMeta = (item["authorMeta"] as Record<string, unknown> | undefined) ?? undefined;
  const candidates =
    metric === "likes"
      ? [item["likesCount"], item["diggCount"], authorMeta?.["heartCount"]]
      : metric === "views"
      ? [item["playCount"], item["viewCount"], item["views"]]
      : [
          item["followersCount"],
          item["followers"],
          item["followerCount"],
          authorMeta?.["fans"],
          item["subscriberCount"],
          item["postsCount"],
        ];

  for (const c of candidates) {
    const n = Number(c);
    if (Number.isFinite(n) && n >= 0 && c !== undefined && c !== null && c !== "") {
      return n;
    }
  }
  return null;
}

function itemMatchesHandle(item: Record<string, unknown>, handle: string): boolean {
  if (!handle) return false;
  const authorMeta = (item["authorMeta"] as Record<string, unknown> | undefined) ?? undefined;
  const names = [
    item["username"],
    item["userName"],
    item["name"],
    item["handle"],
    item["screen_name"],
    authorMeta?.["name"],
  ];
  return names.some((n) => typeof n === "string" && n.toLowerCase().replace(/^@/, "") === handle);
}

async function fetchYouTubeChannelCount(sourceUrl: string, metric: string, apiKey: string): Promise<number | null> {
  const handleMatch = sourceUrl.match(/@([a-zA-Z0-9_.-]+)/);
  const url = handleMatch?.[1]
    ? `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(handleMatch[1])}&key=${apiKey}`
    : `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(sourceUrl.split("/").pop() || "")}&key=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`YouTube API returned HTTP ${res.status}`);
  const json = (await res.json()) as { items?: Array<{ statistics: Record<string, string> }> };
  const stats = json.items?.[0]?.statistics;
  if (!stats) return null;
  return metric === "subscribers" ? Number(stats["subscriberCount"] || 0) : Number(stats["viewCount"] || 0);
}

/** Server handler: syncs BOTH contenders of a VS market (YouTube, TikTok, Instagram, X) */
export const syncVersusMarket = createServerFn({ method: "POST" })
  .validator((d: SyncInput) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

       const { data: mData, error: readErr } = await supabaseAdmin
      .from("markets")
      .select("state, closes_at, versus")
      .eq("id", data.marketId)
      .single();

    if (readErr || !mData) {
      return { status: "error", error: readErr?.message ?? "Market not found" };
    }

    if ((mData as any).state !== "open" || (mData as any).closes_at <= new Date().toISOString()) {
      return { status: "market_closed" };
    }

    const vs = (mData as any)?.versus;
    if (!vs || !vs.left || !vs.right) {
      return { status: "skipped" };
    }

    // Same 2-hour cooldown rule as social markets
    const lastFetched = vs.lastFetchedAt ? new Date(vs.lastFetchedAt).getTime() : 0;
    const syncCount = Number(vs.syncCount ?? 0);
    const COOLDOWN_MS = 2 * 60 * 60 * 1000;
    if (syncCount > 0 && lastFetched > 0 && lastFetched + COOLDOWN_MS > Date.now()) {
      return {
        status: "cooldown",
        retryAfter: new Date(lastFetched + COOLDOWN_MS).toISOString(),
        versus: vs,
      };
    }


    const platform = String(vs.platform ?? "").toLowerCase();
    const metric = String(vs.metric ?? "views").toLowerCase();
    const leftUrl = String(vs.left.sourceUrl ?? "").trim();
    const rightUrl = String(vs.right.sourceUrl ?? "").trim();

    if (!leftUrl || !rightUrl) {
      return { status: "skipped", error: "Missing sourceUrl on left or right" };
    }

    let leftVal: number | null = null;
    let rightVal: number | null = null;

    try {
      if (platform === "youtube") {
        const apiKey = process.env["YOUTUBE_API_KEY"];
        if (!apiKey) throw new Error("YOUTUBE_API_KEY missing");

        if (metric === "views" || metric === "likes") {
          const leftId = extractYouTubeVideoId(leftUrl);
          const rightId = extractYouTubeVideoId(rightUrl);
          if (!leftId || !rightId) throw new Error("Invalid YouTube video URL on VS market");

          // Single batched call fetches both songs at the exact same moment
          const res = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(leftId)},${encodeURIComponent(rightId)}&key=${apiKey}`
          );
          if (!res.ok) throw new Error(`YouTube API returned HTTP ${res.status}`);

          const json = (await res.json()) as {
            items?: Array<{ id?: string; statistics?: Record<string, string> }>;
          };

          const byId = new Map<string, Record<string, string>>();
          for (const item of json.items ?? []) {
            if (item.id && item.statistics) byId.set(item.id, item.statistics);
          }

          const leftStats = byId.get(leftId);
          const rightStats = byId.get(rightId);
          const statKey = metric === "likes" ? "likeCount" : "viewCount";

          leftVal = leftStats ? Number(leftStats[statKey] || 0) : null;
          rightVal = rightStats ? Number(rightStats[statKey] || 0) : null;
        } else {
          const [l, r] = await Promise.all([
            fetchYouTubeChannelCount(leftUrl, metric, apiKey),
            fetchYouTubeChannelCount(rightUrl, metric, apiKey),
          ]);
          leftVal = l;
          rightVal = r;
        }
      } else if (["tiktok", "x", "instagram"].includes(platform)) {
        const apifyToken = process.env["APIFY_API_TOKEN"];
        if (!apifyToken) throw new Error("APIFY_API_TOKEN missing");

        const leftHandle = extractSocialHandle(leftUrl);
        const rightHandle = extractSocialHandle(rightUrl);
        if (!leftHandle || !rightHandle) throw new Error("Invalid social handle on VS market");

        const actorId =
          platform === "tiktok"
            ? "clockworks~free-tiktok-scraper"
            : platform === "instagram"
            ? "apify~instagram-profile-scraper"
            : "quacker~twitter-user-scraper";

        const res = await fetch(`https://api.apify.com/v2/acts/${actorId}/runs?token=${apifyToken}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usernames: [leftHandle, rightHandle],
            profiles: [leftHandle, rightHandle],
          }),
        });

        if (!res.ok) throw new Error(`Apify run failed with HTTP ${res.status}`);

        const run = (await res.json()) as { data?: { defaultDatasetId?: string } };
        const datasetId = run.data?.defaultDatasetId;
        if (datasetId) {
          await new Promise((r) => setTimeout(r, 8000));
          const itemsRes = await fetch(
            `https://api.apify.com/v2/datasets/${datasetId}/items?token=${apifyToken}&limit=10`
          );
          if (itemsRes.ok) {
            const items = (await itemsRes.json()) as Array<Record<string, unknown>>;
            const leftItem = items.find((i) => itemMatchesHandle(i, leftHandle));
            const rightItem = items.find((i) => itemMatchesHandle(i, rightHandle));
            leftVal = leftItem ? pickApifyMetric(leftItem, metric) : null;
            rightVal = rightItem ? pickApifyMetric(rightItem, metric) : null;
          }
        }
      } else {
        return { status: "skipped", error: `Unsupported platform: ${platform}` };
      }
    } catch (err: any) {
      const sanitizedError = String(err?.message || "provider_fetch_failed").replace(/key=[^&]+/i, "key=REDACTED");
      return { status: "provider_error", error: sanitizedError };
    }

    if (leftVal === null && rightVal === null) {
      return { status: "fetch_failed", error: "Could not read either side" };
    }

    const updatedVersus = {
      ...vs,
      left: {
        ...vs.left,
        start: typeof vs.left.start === "number" ? vs.left.start : (leftVal ?? 0),
        current: leftVal ?? vs.left.current ?? 0,
      },
      right: {
        ...vs.right,
        start: typeof vs.right.start === "number" ? vs.right.start : (rightVal ?? 0),
        current: rightVal ?? vs.right.current ?? 0,
      },
      lastFetchedAt: new Date().toISOString(),
      syncCount: Number(vs.syncCount ?? 0) + 1,
    };

    const { error: updateErr } = await (supabaseAdmin.from("markets") as any)
      .update({ versus: updatedVersus as unknown as Json })
      .eq("id", data.marketId);

    if (updateErr) {
      return { status: "error", error: updateErr.message };
    }

      return {
      status: leftVal !== null && rightVal !== null ? "updated" : "partial",
      left: leftVal,
      right: rightVal,
      versus: updatedVersus,
    };

  });

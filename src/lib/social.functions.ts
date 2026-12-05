import { createServerFn } from "@tanstack/react-start";

interface SyncInput {
  marketId: string;
}

/** Server handler: claims lock, calls YouTube/Apify, and completes database snapshot */
export const syncSocialMarket = createServerFn({ method: "POST" })
  .validator((d: SyncInput) => d)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // 1. Claim rate-limited sync lock from Postgres
    const { data: claim, error: claimErr } = await supabaseAdmin.rpc("claim_social_metric_sync", {
      p_market_id: data.marketId,
    });

    if (claimErr || !claim) {
      return { status: "error", error: claimErr?.message ?? "Claim failed" };
    }

    if (claim.status !== "claimed") {
      return claim; // Status: 'cooldown' | 'busy' | 'closed' | 'not_social'
    }

    const social = claim.social;
    const platform = String(social?.platform ?? "").toLowerCase();
    const metric = String(social?.metric ?? "").toLowerCase();
    const sourceUrl = String(social?.sourceUrl ?? "");
    const target = Number(social?.target ?? 0);

    let fetchedMetric: number | null = null;

    try {
      if (platform === "youtube") {
        const apiKey = process.env.YOUTUBE_API_KEY;
        if (!apiKey) throw new Error("YOUTUBE_API_KEY missing");

        // Parse channel handle or ID or video ID
        if (metric === "views" || metric === "likes") {
          const videoMatch = sourceUrl.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
          if (videoMatch?.[1]) {
            const res = await fetch(
              `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${videoMatch[1]}&key=${apiKey}`
            );
            const json = (await res.json()) as { items?: Array<{ statistics: Record<string, string> }> };
            const stats = json.items?.[0]?.statistics;
            if (stats) {
              fetchedMetric = metric === "views" ? Number(stats.viewCount || 0) : Number(stats.likeCount || 0);
            }
          }
        } else {
          // Channel subscribers or views
          const handleMatch = sourceUrl.match(/@([a-zA-Z0-9_.-]+)/);
          const url = handleMatch?.[1]
            ? `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(handleMatch[1])}&key=${apiKey}`
            : `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${encodeURIComponent(sourceUrl.split("/").pop() || "")}&key=${apiKey}`;

          const res = await fetch(url);
          const json = (await res.json()) as { items?: Array<{ statistics: Record<string, string> }> };
          const stats = json.items?.[0]?.statistics;
          if (stats) {
            fetchedMetric = metric === "subscribers" ? Number(stats.subscriberCount || 0) : Number(stats.viewCount || 0);
          }
        }
      } else if (["tiktok", "x", "instagram"].includes(platform)) {
        const apifyToken = process.env.APIFY_API_TOKEN;
        if (!apifyToken) throw new Error("APIFY_API_TOKEN missing");

        // Apify profile / post scraper invocation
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

          if (res.ok) {
            const run = (await res.json()) as { data?: { defaultDatasetId?: string } };
            const datasetId = run.data?.defaultDatasetId;
            if (datasetId) {
              // Wait up to 12s for dataset result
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
      }
    } catch (err) {
      await supabaseAdmin.rpc("complete_social_metric_sync", {
        p_market_id: data.marketId,
        p_metric_value: null,
        p_probability_yes: null,
        p_error_code: String(err),
      });
      return { status: "provider_error", error: String(err) };
    }

    if (fetchedMetric === null || !Number.isFinite(fetchedMetric)) {
      await supabaseAdmin.rpc("complete_social_metric_sync", {
        p_market_id: data.marketId,
        p_metric_value: null,
        p_probability_yes: null,
        p_error_code: "metric_parse_failed",
      });
      return { status: "fetch_failed" };
    }

    // 2. Compute implied probability (YES prob: capped between 0.05 and 0.95 until hit)
    const ratio = target > 0 ? fetchedMetric / target : 0.5;
    const probYes = ratio >= 1 ? 0.98 : Math.max(0.05, Math.min(0.95, Math.round(ratio * 100) / 100));

    // 3. Save snapshot & update outcomes
    const { data: complete } = await supabaseAdmin.rpc("complete_social_metric_sync", {
      p_market_id: data.marketId,
      p_metric_value: fetchedMetric,
      p_probability_yes: probYes,
    });

    return complete ?? { status: "updated", metric: fetchedMetric, probYes };
  });

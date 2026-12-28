import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { evaluateMarketWithGemini } from "@/lib/oracle.functions";
import { syncSocialMarket, syncVersusMarket } from "@/lib/social.functions";

export const Route = createFileRoute("/api/public/cron-sync")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const cronSecret = process.env["LOVABLE_CRON_SECRET"];
        const authHeader = request.headers.get("authorization");
        const url = new URL(request.url);
        const querySecret = url.searchParams.get("secret");

        // Protect route: when LOVABLE_CRON_SECRET is configured, require bearer token or ?secret=
        if (cronSecret) {
          const provided = authHeader?.replace(/^Bearer\s+/i, "") || querySecret;
          if (provided !== cronSecret) {
            return new Response(JSON.stringify({ error: "Unauthorized" }), {
              status: 401,
              headers: { "Content-Type": "application/json" },
            });
          }
        }

        const results = {
          social: {
            updated: 0,
            cooldown: 0,
            busy: 0,
            failed: 0,
            skipped: 0,
          },
          versus: {
            updated: 0,
            partial: 0,
            failed: 0,
            skipped: 0,
          },
          oracle: {
            evaluated: 0,
            autoSettled: 0,
            escalated: 0,
            failed: 0,
          },
          errors: [] as string[],
        };

        try {
          // 1. Sync live YouTube and social telemetry
          const { data: socialMarkets } = await supabaseAdmin
            .from("markets")
            .select("id")
            .eq("state", "open")
            .not("social", "is", null);

          if (socialMarkets && socialMarkets.length > 0) {
            for (const sm of socialMarkets) {
              try {
                const syncRes: any = await syncSocialMarket({ data: { marketId: sm.id } });
                const st = syncRes?.status;
                if (st === "updated") results.social.updated++;
                else if (st === "cooldown") results.social.cooldown++;
                else if (st === "busy") results.social.busy++;
                else if (st === "provider_error" || st === "fetch_failed" || st === "error") results.social.failed++;
                else results.social.skipped++;
              } catch (e: any) {
                results.social.failed++;
                results.errors.push(`Social ${sm.id}: ${e.message}`);
              }
            }
          }

          // 1b. Sync live VS Metrics markets (YouTube, TikTok, Instagram, X)
          const { data: versusMarkets } = await (supabaseAdmin.from("markets") as any)
            .select("id")
            .eq("state", "open")
            .not("versus", "is", null);

          if (versusMarkets && versusMarkets.length > 0) {
            for (const vm of versusMarkets) {
              try {
                const vsRes: any = await syncVersusMarket({ data: { marketId: vm.id } });
                const st = vsRes?.status;
                if (st === "updated") results.versus.updated++;
                else if (st === "partial") results.versus.partial++;
                else if (st === "provider_error" || st === "fetch_failed" || st === "error") results.versus.failed++;
                else results.versus.skipped++;
              } catch (e: any) {
                results.versus.failed++;
                results.errors.push(`Versus ${vm.id}: ${e.message}`);
              }
            }
          }

          // 2. Evaluate markets due for settlement
          const now = new Date().toISOString();
          const { data: dueMarkets } = await supabaseAdmin
            .from("markets")
            .select("id")
            .eq("state", "open")
            .lte("closes_at", now);

          if (dueMarkets && dueMarkets.length > 0) {
            for (const dm of dueMarkets) {
              try {
                const res = await evaluateMarketWithGemini({ data: { marketId: dm.id } });
                results.oracle.evaluated++;
                if (res.status === "settled") {
                  results.oracle.autoSettled++;
                  const { notifyUser, getUserFirstName } = await import("@/lib/push.server");
                  const { data: posRows } = await supabaseAdmin
                    .from("positions")
                    .select("user_id, title")
                    .eq("market_id", dm.id);
                  const uniqueUsers = Array.from(new Set((posRows ?? []).map((p) => p.user_id)));
                  const marketTitle = posRows?.[0]?.title || "A market you traded";
                  await Promise.all(
                    uniqueUsers.map(async (uid) => {
                      const firstName = await getUserFirstName(uid);
                      await notifyUser(uid, {
                        title: firstName ? `${firstName}, market settled` : "Market settled",
                        body: `"${marketTitle}" has resolved. Tap to check your result and balance.`,
                        url: `/market/${dm.id}`,
                        tag: `settled-${dm.id}`,
                      });
                    }),
                  );
                } else if (res.status === "escalated_to_admin") {
                  results.oracle.escalated++;
                }
                await new Promise((r) => setTimeout(r, 600));
              } catch (e: any) {
                results.oracle.failed++;
                results.errors.push(`Oracle ${dm.id}: ${e.message}`);
              }
            }
          }

          // 3. Closing-soon nudges (quiet hours: skip 22:00–07:30 EAT)
          const eatNow = new Date(Date.now() + 3 * 60 * 60 * 1000);
          const eatMinutes = eatNow.getUTCHours() * 60 + eatNow.getUTCMinutes();
          const isAwakeEAT = eatMinutes >= 7 * 60 + 30 && eatMinutes < 22 * 60;

          if (isAwakeEAT) {
            const soonIso = new Date(Date.now() + 60 * 60 * 1000).toISOString();
            const { data: closingMarkets } = await supabaseAdmin
              .from("markets")
              .select("id, question, closes_at")
              .eq("state", "open")
              .gt("closes_at", now)
              .lte("closes_at", soonIso)
              .limit(3);

            if (closingMarkets?.length) {
              const { notifyUser, getUserFirstName } = await import("@/lib/push.server");
              const { data: posRows } = await supabaseAdmin
                .from("positions")
                .select("user_id, market_id")
                .in("market_id", closingMarkets.map((m) => m.id));

              const holdersByMarket = new Map<string, Set<string>>();
              for (const p of posRows ?? []) {
                if (!holdersByMarket.has(p.market_id)) holdersByMarket.set(p.market_id, new Set());
                holdersByMarket.get(p.market_id)!.add(p.user_id);
              }

              for (const cm of closingMarkets) {
                const holders = Array.from(holdersByMarket.get(cm.id) ?? []);
                await Promise.all(
                  holders.map(async (uid) => {
                    const firstName = await getUserFirstName(uid);
                    await notifyUser(uid, {
                      title: firstName ? `${firstName}, closing soon` : "Market closing soon",
                      body: `"${cm.question}" closes in under an hour.`,
                      url: `/market/${cm.id}`,
                      tag: `closing-${cm.id}`,
                    });
                  }),
                );
              }
            }
          }

          return new Response(JSON.stringify({ success: true, results }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err: any) {
          return new Response(JSON.stringify({ success: false, error: err.message }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          });
        }
      },
    },
  },
});

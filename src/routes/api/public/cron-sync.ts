import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { evaluateMarketWithGemini } from "@/lib/oracle.functions";
import { syncSocialMarket } from "@/lib/social.functions";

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
                if (res.status === "settled") results.oracle.autoSettled++;
                else if (res.status === "escalated_to_admin") results.oracle.escalated++;
                await new Promise((r) => setTimeout(r, 600));
              } catch (e: any) {
                results.oracle.failed++;
                results.errors.push(`Oracle ${dm.id}: ${e.message}`);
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

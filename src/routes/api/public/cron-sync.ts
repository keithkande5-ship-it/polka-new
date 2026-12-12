import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { evaluateMarketWithGemini } from "@/lib/oracle.functions";
import { syncSocialMarket } from "@/lib/social.functions";

export const Route = createFileRoute("/api/public/cron-sync")({
  server: {
    handlers: {
      GET: async () => {
        const results = {
          socialSynced: 0,
          evaluated: 0,
          autoSettled: 0,
          escalated: 0,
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
                await syncSocialMarket({ data: { marketId: sm.id } });
                results.socialSynced++;
              } catch (e: any) {
                results.errors.push(`Social ${sm.id}: ${e.message}`);
              }
            }
          }

          // 2. Evaluate markets that have reached closes_at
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
                results.evaluated++;
                if (res.status === "settled") results.autoSettled++;
                if (res.status === "escalated_to_admin") results.escalated++;
                await new Promise((r) => setTimeout(r, 600));
              } catch (e: any) {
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

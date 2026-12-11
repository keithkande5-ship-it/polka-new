import { json } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { evaluateMarketWithGemini } from "@/lib/oracle.functions";
import { syncSocialMarket } from "@/lib/social.functions";

export const APIRoute = {
  GET: async () => {
    const results = { socialSynced: 0, evaluated: 0, autoSettled: 0, escalated: 0, errors: [] as string[] };

    try {
      // 1. Sync all active YouTube & social telemetry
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

      // 2. Sequential batch resolution for expired or target-ready markets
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
            // Bounded sleep to save Gemini RPM quotas
            await new Promise((r) => setTimeout(r, 600));
          } catch (e: any) {
            results.errors.push(`Oracle ${dm.id}: ${e.message}`);
          }
        }
      }

      return json({ success: true, timestamp: now, results });
    } catch (err: any) {
      return json({ success: false, error: err.message }, { status: 500 });
    }
  },
};

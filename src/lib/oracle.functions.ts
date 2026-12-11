import { createServerFn } from "@tanstack/react-start";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const evaluateMarketWithGemini = createServerFn({ method: "POST" })
  .validator((d: { marketId: string }) => d)
  .handler(async ({ data }) => {
    const apiKey = process.env["GEMINI_API_KEY"];
    if (!apiKey) throw new Error("GEMINI_API_KEY not configured in environment");

    const { data: m, error } = await supabaseAdmin
      .from("markets")
      .select("*")
      .eq("id", data.marketId)
      .single();

    if (error || !m) throw new Error("Market not found");
    if (m.resolved || m.state === "settled") return { status: "already_settled" };

    const outcomesList = Array.isArray(m.outcomes) ? (m.outcomes as any[]).map((o: any) => o.label) : ["Yes", "No"];

    // 3-way debate prompt in 1 call to preserve tokens
    const prompt = `You are the Supreme Resolution Oracle for Kenyan prediction market Polka.
Market Question: "${m.title}"
Category: "${m.category}"
Official Resolution Rules: "${m.rules || 'Official verifiable outcome applies'}"
Valid Outcomes: ${JSON.stringify(outcomesList)}
Telemetry attached:
- Weather: ${JSON.stringify(m.weather || null)}
- Social: ${JSON.stringify(m.social || null)}
- Crypto: ${JSON.stringify(m.crypto || null)}

Current Date/Time: ${new Date().toISOString()}

Conduct an internal debate:
1. Advocate: Present the strongest verified facts for the most likely outcome.
2. Skeptic: Challenge whether the event has definitively concluded under the rules.
3. Arbitrator: Weigh both sides and produce the final verdict.

Respond ONLY with valid JSON:
{
  "concluded": boolean,
  "winning_outcome": string, // must match one of Valid Outcomes exactly
  "confidence": number, // between 0.00 and 1.00
  "advocate_argument": string,
  "skeptic_argument": string,
  "verdict_reasoning": string
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
        }),
      }
    );

    const json = await res.json();
    const parsed = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text || "{}");

    const auditRecord = {
      evaluated_at: new Date().toISOString(),
      winning_outcome: parsed.winning_outcome,
      confidence: parsed.confidence,
      reasoning: parsed.verdict_reasoning,
      advocate: parsed.advocate_argument,
      skeptic: parsed.skeptic_argument,
    };

    // Auto-settle if concluded with >= 75% confidence
    if (parsed.concluded && parsed.confidence >= 0.75 && parsed.winning_outcome) {
      await supabaseAdmin.rpc("settle_market", {
        p_market_id: m.id,
        p_winning_outcome: parsed.winning_outcome,
      });
      await supabaseAdmin
        .from("markets")
        .update({
          proposed: { ...auditRecord, status: "auto_settled" },
        })
        .eq("id", m.id);

      return { status: "settled", ...auditRecord };
    } else {
      // Escalate to Admin Settlement Desk
      await supabaseAdmin
        .from("markets")
        .update({
          state: "proposed",
          proposed: { ...auditRecord, status: "escalated_to_admin" },
        })
        .eq("id", m.id);

      return { status: "escalated_to_admin", ...auditRecord };
    }
  });

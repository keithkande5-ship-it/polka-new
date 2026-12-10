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

    const prompt = `You are an impartial settlement oracle for Kenyan prediction market Polka.
Market Question: "${m.title}"
Category: "${m.category}"
Rules: "${m.rules || 'Official public outcome applies'}"
Valid Outcomes: ${JSON.stringify(Array.isArray(m.outcomes) ? (m.outcomes as any[]).map((o: any) => o.label) : [])}
Weather telemetry: ${JSON.stringify((m as any).weather || null)}
Music telemetry: ${JSON.stringify((m as any).music || null)}
Social telemetry: ${JSON.stringify(m.social || null)}

Current Date/Time: ${new Date().toISOString()}

Determine if this event has concluded and what the winning outcome is.
Respond ONLY with a JSON object in this format:
{
  "concluded": boolean,
  "winning_outcome": string,
  "confidence": number, // between 0.00 and 1.00
  "evidence": string
}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    const json = await res.json();
    const parsed = JSON.parse(json.candidates?.[0]?.content?.parts?.[0]?.text || "{}");

    // Decision Logic: >= 0.60 auto-settles, < 0.60 escalates to admin
    if (parsed.concluded && parsed.confidence >= 0.60 && parsed.winning_outcome) {
      await supabaseAdmin.rpc("settle_market", {
        p_market_id: m.id,
        p_winning_outcome: parsed.winning_outcome,
      });
      return { status: "settled", outcome: parsed.winning_outcome, confidence: parsed.confidence, evidence: parsed.evidence };
    } else {
      await supabaseAdmin
        .from("markets")
        .update({
          state: "proposed",
          proposed: { status: "escalated_to_admin", confidence: parsed.confidence, reasoning: parsed.evidence },
        })
        .eq("id", m.id);
      return { status: "escalated_to_admin", confidence: parsed.confidence, evidence: parsed.evidence };
    }
  });

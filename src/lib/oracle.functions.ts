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

    const rawOutcomes = Array.isArray(m.outcomes) ? (m.outcomes as any[]) : [];
    const outcomeLabels = rawOutcomes.map((o: any) => o.label || o.id);
    const marketQuestion = m.title || "Unknown market";

    const prompt = `You are the Polka Autonomous Settlement Oracle for Kenyan prediction markets.
Evaluate whether this prediction market has officially concluded based on verified factual reports.

Market Question: "${marketQuestion}"
Category: "${m.category || "General"}"
Resolution Rules: "${m.rules || "Official verifiable outcome applies"}"
Official Verification Source: "${m.oracle || "Public verifiable domain"}"
Valid Outcome Labels (MUST match one of these verbatim): ${JSON.stringify(outcomeLabels)}

Provide your resolution analysis strictly matching the requested JSON format.`;

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            responseSchema: {
              type: "OBJECT",
              properties: {
                concluded: { type: "BOOLEAN" },
                winning_outcome: { type: "STRING" },
                confidence: { type: "NUMBER" },
                primary_evidence_url: { type: "STRING" },
                advocate_argument: { type: "STRING" },
                skeptic_argument: { type: "STRING" },
                verdict_reasoning: { type: "STRING" },
              },
              required: ["concluded", "winning_outcome", "confidence", "verdict_reasoning"],
            },
          },
        }),
      }
    );

    const json = await geminiRes.json();
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error("Empty response from Gemini: " + JSON.stringify(json.error || "No candidate"));

    const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
    let verdict: any;
    try {
      verdict = JSON.parse(cleanJson);
    } catch {
      throw new Error(`Invalid JSON from Gemini: ${cleanJson.slice(0, 120)}`);
    }

    const matchedOutcome = outcomeLabels.find(
      (lbl) => lbl.trim().toLowerCase() === String(verdict.winning_outcome || "").trim().toLowerCase()
    );

    const auditRecord = {
      evaluated_at: new Date().toISOString(),
      ...verdict,
      matched_outcome: matchedOutcome ?? null,
    };

    if (verdict.concluded && verdict.confidence >= 0.85 && matchedOutcome) {
      await supabaseAdmin.rpc("settle_market", {
        p_market_id: m.id,
        p_winning_outcome: matchedOutcome,
      });

      await supabaseAdmin
        .from("markets")
        .update({
          proposed: { ...auditRecord, status: "auto_settled" },
        })
        .eq("id", m.id);

      return { status: "settled", ...auditRecord };
    } else {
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

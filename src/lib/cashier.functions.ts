import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { boundCashierPhone, cashierQuote } from "./trading-rules";

/** Start an M-Pesa STK push deposit through PalPluss. Credit happens only after verified webhook/poll. */
export const startDeposit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ amount: z.number().int().min(10).max(150000), phone: z.string().max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const pal = await import("./palpluss.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof, error: profileError } = await supabaseAdmin.from("profiles").select("phone,frozen").eq("id", context.userId).single();
    if (profileError || !prof) throw new Error("Profile could not be verified");
    if (prof?.frozen) throw new Error("Account is frozen");
    const phone = boundCashierPhone(prof.phone, data.phone);
    if (!phone) throw new Error(prof.phone ? "Use the M-Pesa number saved to your profile" : "Save your M-Pesa number before depositing");
    const q = cashierQuote(data.amount, true);
    const reference = "PK" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
    const { data: row, error } = await supabaseAdmin
      .from("cashier_transactions")
      .insert({ user_id: context.userId, type: "deposit", amount: data.amount, fee: q.fee, net: q.net, phone, status: "pending", reference })
      .select("id")
      .single();
    if (error || !row) throw new Error("Could not start deposit");
    try {
      const tx = await pal.stkPush({ amount: data.amount, phone, reference });
      await supabaseAdmin.from("cashier_transactions").update({ palpluss_id: tx.transactionId, updated_at: new Date().toISOString() }).eq("id", row.id);
    } catch (e) {
      await supabaseAdmin.rpc("finalize_cashier", { p_id: row.id, p_status: "FAILED", p_receipt: null as unknown as string, p_payload: { error: String(e) } });
      throw e instanceof Error ? e : new Error("M-Pesa request failed");
    }
    return { id: row.id, reference };
  });

/** Poll fallback: re-verify a pending transaction directly with PalPluss. */
export const checkCashier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: t } = await supabaseAdmin.from("cashier_transactions").select("*").eq("id", data.id).single();
    if (!t || t.user_id !== context.userId) throw new Error("Not found");
    if (t.palpluss_id && ["pending", "processing"].includes(t.status ?? "")) {
      const pal = await import("./palpluss.server");
      const tx = await pal.getTransaction(t.palpluss_id).catch(() => null);
      if (tx && ["SUCCESS", "FAILED", "CANCELLED", "EXPIRED", "REVERSED"].includes(tx.status)) {
        await supabaseAdmin.rpc("finalize_cashier", { p_id: t.id, p_status: tx.status, p_receipt: (tx.mpesaReceipt ?? tx.mpesa_receipt ?? null) as string, p_payload: tx as never });
      }
    }
    const { data: fresh } = await supabaseAdmin.from("cashier_transactions").select("status, mpesa_receipt").eq("id", data.id).single();
    return { status: fresh?.status ?? "pending", receipt: fresh?.mpesa_receipt ?? null };
  });

/** Finance staff: release a pending withdrawal through PalPluss B2C. */
export const releaseWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const [{ data: fin }, { data: sa }] = await Promise.all([
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "finance" }),
      context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" }),
    ]);
    if (!fin && !sa) throw new Error("Finance staff only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Claim atomically so a double click cannot pay twice.
    const { data: t } = await supabaseAdmin
      .from("cashier_transactions")
      .update({ status: "processing", reviewed_by: context.userId, updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("type", "withdrawal").eq("status", "pending")
      .select("*").single();
    if (!t) throw new Error("Withdrawal is not pending");
    const pal = await import("./palpluss.server");
    try {
      const { data: owner, error: ownerError } = await supabaseAdmin.from("profiles").select("phone").eq("id", t.user_id).maybeSingle();
      const phone = ownerError || !owner ? null : boundCashierPhone(owner.phone, t.phone);
      if (!phone) {
        await supabaseAdmin
          .from("cashier_transactions")
          .update({ status: "pending", reviewed_by: null, updated_at: new Date().toISOString() })
          .eq("id", t.id)
          .eq("status", "processing");
        throw new Error("Withdrawal recipient must match the phone saved on the trader's profile");
      }
      const tx = await pal.b2cPayout({ amount: Number(t.net ?? t.amount), phone, reference: t.reference ?? t.id });
      await supabaseAdmin.from("cashier_transactions").update({ palpluss_id: tx.transactionId }).eq("id", t.id);
    } catch (e) {
      await supabaseAdmin.rpc("finalize_cashier", { p_id: t.id, p_status: "FAILED", p_receipt: null as unknown as string, p_payload: { error: String(e) } });
      throw e instanceof Error ? e : new Error("Payout failed");
    }
    return { ok: true };
  });
/** Trader: request an M-Pesa withdrawal. Auto-dispatches to PalPluss B2C if <= 10,000 KES, holds for admin if larger. */
export const startWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ amount: z.number().int().min(20).max(150000), phone: z.string().max(20) }).parse(d))
  .handler(async ({ data, context }) => {
    const pal = await import("./palpluss.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof, error: profileError } = await supabaseAdmin.from("profiles").select("phone,frozen").eq("id", context.userId).single();
    if (profileError || !prof) throw new Error("Profile could not be verified");
    if (prof.frozen) throw new Error("Account is frozen");
    const phone = boundCashierPhone(prof.phone, data.phone);
    if (!phone) throw new Error(prof.phone ? "Use the M-Pesa number saved to your profile" : "Save your M-Pesa number before withdrawing");

    const q = cashierQuote(data.amount, false);
    const { data: txId, error: rpcErr } = await context.supabase.rpc("request_withdrawal", {
      p_amount: data.amount,
      p_fee: q.fee,
      p_phone: phone,
    });
    if (rpcErr || !txId) throw new Error(rpcErr?.message ?? "Could not initiate withdrawal");

    const id = typeof txId === "string" ? txId : (txId as { id?: string })?.id ?? String(txId);

    // Auto-dispatch payouts (<= KES 10,000) directly via PalPluss B2C
    let autoDispatched = false;
    if (q.net <= 10000) {
      try {
        const reference = "WD" + crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
        await supabaseAdmin.from("cashier_transactions").update({ reference, status: "processing" }).eq("id", id);
        const payout = await pal.b2cPayout({ amount: q.net, phone, reference });
        await supabaseAdmin.from("cashier_transactions").update({ palpluss_id: payout.transactionId }).eq("id", id);
        autoDispatched = true;
      } catch (e) {
        console.error("Auto-payout failed, keeping in review queue:", e);
      }
    }

    return { id, autoDispatched };
  });

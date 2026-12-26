import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Payload = z.object({
  event: z.string().optional(),
  transaction: z.object({
    id: z.string().min(1).max(100),
    external_reference: z.string().max(100).nullable().optional(),
  }).passthrough(),
});

// PalPluss callbacks are unsigned, so we never trust the body: we look up our own
// pending row and re-fetch the transaction from PalPluss with our private key.
export const Route = createFileRoute("/api/public/palpluss-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Payload.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("bad request", { status: 400 });
        const { id } = parsed.data.transaction;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const pal = await import("@/lib/palpluss.server");
               const { data: row } = await supabaseAdmin
          .from("cashier_transactions").select("id, user_id, amount, net, type, status, reference")
          .eq("palpluss_id", id).maybeSingle();
        if (!row) return new Response("ok");
        const tx = await pal.getTransaction(id).catch(() => null);
        if (!tx) return new Response("verify failed", { status: 502 });
        const ref = tx.accountReference ?? tx.reference;
        if (ref && row.reference && ref.slice(0, 12) !== row.reference.slice(0, 12)) return new Response("ok");
        if (!["SUCCESS", "FAILED", "CANCELLED", "EXPIRED", "REVERSED"].includes(tx.status)) return new Response("ok");
        await supabaseAdmin.rpc("finalize_cashier", {
          p_id: row.id,
          p_status: tx.status,
          p_receipt: (tx.mpesaReceipt ?? tx.mpesa_receipt ?? null) as string,
          p_payload: tx as never,
        });

        if (row.status !== tx.status && row.user_id) {
          const { notifyUser, getUserFirstName } = await import("@/lib/push.server");
          const firstName = await getUserFirstName(row.user_id);
          const greeting = firstName ? `${firstName}, ` : "";
          const isDeposit = row.type === "deposit";
          const amount = Number(isDeposit ? (row.net ?? row.amount) : row.amount).toLocaleString("en-KE");
          const succeeded = tx.status === "SUCCESS";
          await notifyUser(row.user_id, {
            title: succeeded
              ? isDeposit
                ? "Deposit confirmed"
                : "Withdrawal sent"
              : isDeposit
                ? "Deposit failed"
                : "Withdrawal failed",
            body: succeeded
              ? isDeposit
                ? `${greeting}KES ${amount} has been credited to your Polka balance.`
                : `${greeting}KES ${amount} is on the way to your M-Pesa.`
              : `${greeting}your ${isDeposit ? "deposit" : "withdrawal"} of KES ${amount} did not go through (${tx.status.toLowerCase()}).`,
            url: "/cashier",
            tag: `cashier-${row.id}`,
          });
        }
        return new Response("ok");

      },
    },
  },
});

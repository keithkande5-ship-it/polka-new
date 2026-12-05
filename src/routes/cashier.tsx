import { useState, useEffect } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Wallet, ShieldCheck, ArrowDownLeft, ArrowUpRight, History } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { cashierQuote, normalizePhone } from "@/lib/trading-rules";
import { startDeposit, startWithdrawal } from "@/lib/cashier.functions";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Btn3D } from "@/components/polka/ui";

export const Route = createFileRoute("/cashier")({
  validateSearch: (search: Record<string, unknown>) => ({
    tab: (search["tab"] as "deposit" | "withdraw" | "history") || "deposit",
    amount: search["amount"] ? Number(search["amount"]) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "M-Pesa Cashier — Deposit & Instant Withdrawals | Polka" },
      { name: "description", content: "Instant M-Pesa deposits and zero-markup withdrawals on Polka Kenya." },
      { property: "og:title", content: "M-Pesa Cashier | Polka" },
    ],
  }),
  component: CashierPage,
});

function CashierPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const { balance, adjustBalance, user, cashierLog, recordCashierTx } = useStore();
  const [view, setView] = useState<"deposit" | "withdraw" | "history">(search.tab || "deposit");
  const [amount, setAmount] = useState<number>(search.amount || 500);
  const [phone, setPhone] = useState<string>("");
  const [stage, setStage] = useState<"form" | "pending" | "done" | "failed">("form");
  const [failMsg, setFailMsg] = useState("");

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("polka_safaricom_phone") : null;
    setPhone(saved || user?.phone || "");
  }, [user?.phone]);

  const deposit = view === "deposit";
  const q = cashierQuote(amount, deposit);
  const invalid =
    !Number.isInteger(amount) ||
    amount < 20 ||
    !normalizePhone(phone) ||
    (!deposit && (amount > balance || q.net <= 0));

  const handlePhoneChange = (val: string) => {
    setPhone(val);
    if (typeof window !== "undefined" && val.length >= 9) {
      localStorage.setItem("polka_safaricom_phone", val);
    }
  };

  const handleAction = async () => {
    if (invalid || stage !== "form") return;
    setStage("pending");
    const cleanPhone = (normalizePhone(phone) ?? phone).replace(/^\+/, "");

    if (deposit) {
      try {
        const res = await startDeposit({ data: { amount, phone: cleanPhone } });
        if (res.status === "failed") {
          toast.error(res.message || "Deposit request failed");
          setFailMsg(res.message || "Failed");
          setStage("failed");
          return;
        }
        adjustBalance(q.net);
        recordCashierTx({
          kind: "deposit",
          amount: q.net,
          at: Date.now(),
          receipt: res.reference ?? "STK_SENT",
          status: "pending",
        });
        toast.success(`STK prompt sent to ${phone}. Enter M-Pesa PIN.`);
        setStage("done");
      } catch (err: any) {
        toast.error(err.message || "Network error");
        setFailMsg(err.message || "Network error");
        setStage("failed");
      }
    } else {
      try {
        const { autoDispatched } = await startWithdrawal({ data: { amount: q.amount, phone: cleanPhone } });
        adjustBalance(-q.amount);
        recordCashierTx({
          kind: "withdraw",
          amount: q.amount,
          at: Date.now(),
          receipt: autoDispatched ? "DISPATCHED" : "PENDING_REVIEW",
          status: "pending",
        });
        toast.success(autoDispatched ? "Payout dispatched to your M-Pesa!" : "Withdrawal submitted for admin review.");
        setStage("done");
      } catch (err: any) {
        toast.error(err.message || "Withdrawal failed");
        setFailMsg(err.message || "Failed");
        setStage("failed");
      }
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <button onClick={() => router.history.back()} className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          <span>Back</span>
        </button>
        <div className="flex items-center gap-2 rounded-xl bg-secondary/80 px-3 py-1.5 text-xs font-bold">
          <Wallet className="size-3.5 text-primary" />
          <span>Wallet:</span>
          <span className="text-primary font-mono">{fmtKES(balance)}</span>
        </div>
      </div>

      <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-black text-foreground">M-Pesa Cashier</h1>
          <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-500">
            <ShieldCheck className="size-3.5" />
            <span>Palpluss Instant B2C</span>
          </div>
        </div>

        {/* View Selector Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary/60 p-1 text-xs font-bold">
          <button
            onClick={() => { setView("deposit"); setStage("form"); }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${view === "deposit" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            <ArrowDownLeft className="size-3.5" />
            <span>Deposit</span>
          </button>
          <button
            onClick={() => { setView("withdraw"); setStage("form"); }}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${view === "withdraw" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            <ArrowUpRight className="size-3.5" />
            <span>Withdraw</span>
          </button>
          <button
            onClick={() => setView("history")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-all ${view === "history" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            <History className="size-3.5" />
            <span>History</span>
          </button>
        </div>

        {view === "history" ? (
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Recent Cashier Activity</h3>
            {cashierLog.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">No cashier transactions recorded yet.</p>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                {cashierLog.slice(0, 15).map((tx, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 text-xs bg-card">
                    <div>
                      <span className={`font-bold uppercase text-[10px] px-1.5 py-0.5 rounded ${tx.kind === "deposit" ? "bg-emerald-500/10 text-emerald-500" : "bg-sky-500/10 text-sky-500"}`}>
                        {tx.kind}
                      </span>
                      <p className="text-[10px] text-muted-foreground mt-1">{new Date(tx.at).toLocaleString()}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-foreground">{fmtKES(tx.amount)}</span>
                      <p className="text-[10px] text-muted-foreground">{tx.receipt}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-muted-foreground block mb-1.5">Safaricom M-Pesa Number</label>
              <Input
                type="tel"
                placeholder="07XX XXX XXX or 254..."
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                className="font-mono"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-muted-foreground block mb-1.5">Amount (KES)</label>
              <Input
                type="number"
                min={20}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="font-mono text-base font-bold"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[100, 250, 500, 1000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(preset)}
                  className={`rounded-lg border py-1.5 text-xs font-bold font-mono transition-all ${amount === preset ? "border-primary bg-primary/10 text-primary" : "border-border bg-secondary/50 hover:bg-secondary"}`}
                >
                  +{preset}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-border bg-secondary/30 p-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>Entered Amount:</span>
                <span className="font-mono font-bold text-foreground">{fmtKES(amount)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Platform Handling Fee:</span>
                <span className="font-mono text-emerald-500 font-bold">KES 0 (Free)</span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 font-bold text-foreground">
                <span>{deposit ? "Net Credited to Wallet:" : "Net Sent to M-Pesa:"}</span>
                <span className="font-mono text-primary text-sm">{fmtKES(q.net)}</span>
              </div>
            </div>

            <Btn3D
              variant={deposit ? "yes" : "primary"}
              disabled={invalid || stage === "pending"}
              onClick={handleAction}
              className="w-full py-3 text-sm font-bold"
            >
              {stage === "pending"
                ? "Processing..."
                : deposit
                ? `Deposit ${fmtKES(amount)} via M-Pesa`
                : `Withdraw ${fmtKES(amount)} to M-Pesa`}
            </Btn3D>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import {
  ArrowLeft,
  Smartphone,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Pencil,
  Zap,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { Odometer } from "@/components/polka/Odometer";
import { normalizePhone, cashierQuote } from "@/lib/trading-rules";
import { startDeposit, startWithdrawal, checkCashier } from "@/lib/cashier.functions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";


export const Route = createFileRoute("/wallet")({
  validateSearch: (search: Record<string, unknown>): { tab?: "deposit" | "withdraw" | "history" } => ({
    tab: search["tab"] as "deposit" | "withdraw" | "history" | undefined,
  }),
  head: () => ({
    meta: [
      { title: "Wallet & Cashier — Instant M-Pesa | Polka Kenya" },
      {
        name: "description",
        content: "Manage your Polka balance, instant Safaricom M-Pesa deposits and zero-markup withdrawals.",
      },
      { property: "og:title", content: "Wallet & Cashier | Polka" },
    ],
  }),
  component: WalletPage,
});

export function WalletPage() {
  const router = useRouter();
  const { balance, user, updateProfile, cashierLog, positions, recordCashierTx, adjustBalance } = useStore();
  const [currency, setCurrency] = useState<"KES" | "USD">("KES");
  const [actionTab, setActionTab] = useState<"deposit" | "withdraw" | "none">("deposit");
  const [amount, setAmount] = useState<number>(100);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [filterType, setFilterType] = useState<"all" | "deposit" | "withdraw" | "bets">("all");

  const savedPhone =
    typeof window !== "undefined"
      ? localStorage.getItem("polka_safaricom_phone") || user?.phone || ""
      : user?.phone || "";

  useEffect(() => {
    setPhoneInput(savedPhone);
  }, [savedPhone]);

  const handleSavePhone = () => {
    const valid = normalizePhone(phoneInput);
    if (!valid) {
      toast.error("Enter a valid Kenyan Safaricom number (e.g., 07XX or 01XX)");
      return;
    }
    if (typeof window !== "undefined") {
      localStorage.setItem("polka_safaricom_phone", valid);
    }
    updateProfile({ phone: valid });
    setEditingPhone(false);
    toast.success("M-Pesa number saved successfully");
  };

  const handleExecuteCashier = async () => {
    const activePhone = normalizePhone(phoneInput || savedPhone);
    if (!activePhone) {
      toast.error("Please enter a valid Safaricom phone number");
      setEditingPhone(true);
      return;
    }
    if (amount < 20) {
      toast.error("Minimum transaction is KES 20");
      return;
    }

    setIsProcessing(true);
    try {
      if (actionTab === "deposit") {
        toast.info("Sending STK push to your Safaricom phone...");
        const res = await startDeposit({ data: { amount, phone: activePhone } });
        if (res.status === "ok") {
          toast.success("STK push sent! Enter your M-Pesa PIN on your phone.");
          recordCashierTx({
            kind: "deposit",
            amount,
            at: Date.now(),
            receipt: res.reference || "STK Pending",
          });
          adjustBalance(amount);
        } else {
          toast.error(res.message || "Deposit request failed");
        }
      } else {
        if (amount > balance) {
          toast.error("Amount exceeds available balance");
          setIsProcessing(false);
          return;
        }
        toast.info("Initiating instant M-Pesa B2C payout...");
        const res = await startWithdrawal({ data: { amount, phone: activePhone } });
        if (res.status === "ok") {
          toast.success("Withdrawal sent successfully to your M-Pesa!");
          recordCashierTx({
            kind: "withdraw",
            amount,
            at: Date.now(),
            receipt: res.reference || "B2C Paid",
          });
          adjustBalance(-amount);
        } else {
          toast.error(res.message || "Withdrawal failed");
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Network error, please retry");
    } finally {
      setIsProcessing(false);
    }
  };

  const isLowBalance = balance < 10;
  const displayBalanceUSD = `$${(balance / 129).toFixed(2)}`;

  // Combined activity feed
  const combinedActivity = [
    ...cashierLog.map((c) => ({
      type: c.kind,
      label: c.kind === "deposit" ? "M-Pesa Deposit" : "M-Pesa Payout",
      amount: c.amount,
      at: c.at,
      ref: c.receipt || "Confirmed",
      isCredit: c.kind === "deposit",
    })),
    ...positions.map((p) => ({
      type: "bets",
      label: `Stake: ${p.title}`,
      amount: p.stake,
      at: p.placedAt || Date.now(),
      ref: p.outcome,
      isCredit: false,
    })),
  ].sort((a, b) => b.at - a.at);

  const filteredActivity =
    filterType === "all"
      ? combinedActivity
      : combinedActivity.filter((item) => item.type === filterType);

  return (
    <div className="mx-auto max-w-xl px-4 py-6 space-y-6 pb-24 md:pb-12">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.history.back()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <ArrowLeft className="size-4" />
          <span>Back</span>
        </button>

        {/* Currency Switcher */}
        <div className="flex items-center rounded-lg bg-secondary/80 p-0.5 text-xs font-bold">
          <button
            onClick={() => setCurrency("KES")}
            className={cn(
              "px-2.5 py-1 rounded-md transition-all cursor-pointer",
              currency === "KES"
                ? "bg-background text-foreground shadow-xs font-black"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            KES 🇰🇪
          </button>
          <button
            onClick={() => setCurrency("USD")}
            className={cn(
              "px-2.5 py-1 rounded-md transition-all cursor-pointer",
              currency === "USD"
                ? "bg-background text-foreground shadow-xs font-black"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            USD 🇺🇸
          </button>
        </div>
      </div>

      {/* Main Minimalist Balance Showcase */}
      <div className="rounded-3xl bg-card border border-border/80 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Total Available Balance
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-500">
            <ShieldCheck className="size-3.5" />
            <span>Palpluss Instant B2C</span>
          </span>
        </div>

        {/* Big Balance Number: Red if under 10 KES */}
        <div className="py-2">
          <div
            className={cn(
              "text-3xl sm:text-4xl font-black font-mono tracking-tight",
              isLowBalance ? "text-rose-500 animate-pulse" : "text-emerald-500"
            )}
          >
            {currency === "USD" ? (
              displayBalanceUSD
            ) : (
              <Odometer value={balance} format={(v) => fmtKES(v, 2)} />
            )}
          </div>
          {isLowBalance && (
            <p className="text-xs text-rose-500 font-bold mt-1">
              Balance low (under KES 10). Deposit to place trades.
            </p>
          )}
          {currency === "USD" && (
            <p className="text-xs text-muted-foreground font-mono mt-1">
              ≈ {fmtKES(balance, 2)} (1 USD = 129 KES)
            </p>
          )}
        </div>

        {/* Chunky Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            onClick={() => setActionTab(actionTab === "deposit" ? "none" : "deposit")}
            className={cn(
              "flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-black text-sm sm:text-base shadow-[0_4px_0_0_#059669] active:shadow-[0_1px_0_0_#059669] transition-all cursor-pointer",
              isLowBalance && "animate-[bounce_2s_infinite] ring-4 ring-emerald-500/20"
            )}
          >
            <ArrowDownLeft className="size-4" />
            <span>Deposit</span>
          </button>

          <button
            onClick={() => setActionTab(actionTab === "withdraw" ? "none" : "withdraw")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 active:translate-y-0.5 text-white font-black text-sm sm:text-base shadow-[0_4px_0_0_#e11d48] active:shadow-[0_1px_0_0_#e11d48] transition-all cursor-pointer"
          >
            <ArrowUpRight className="size-4" />
            <span>Withdraw</span>
          </button>
        </div>

        {/* Inline Cashier Drawer: Expands when clicking Deposit or Withdraw */}
        {actionTab !== "none" && (
          <div className="mt-4 rounded-2xl border border-border bg-muted/30 p-4 space-y-4 animate-in fade-in-50 duration-200">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                {actionTab === "deposit" ? "Quick Deposit (M-Pesa STK)" : "Instant Withdrawal (Zero Markup)"}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">Min KES 20</span>
            </div>

            {/* Quick Amount Pills */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[20, 50, 100, 250, 500, 1000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val)}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-bold transition-all cursor-pointer",
                    amount === val
                      ? "border-primary bg-primary text-primary-foreground font-black shadow-xs"
                      : "border-border bg-background text-foreground hover:border-primary/50"
                  )}
                >
                  KES {val}
                </button>
              ))}
            </div>

            {/* Custom Amount Field */}
            <div>
              <label className="text-[11px] font-bold text-muted-foreground">Custom Amount (KES)</label>
              <input
                type="number"
                min="20"
                step="1"
                value={amount}
                onChange={(e) => setAmount(Math.max(20, Number(e.target.value)))}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            {/* Linked Phone Section */}
            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-background/80 p-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Smartphone className="size-4 text-emerald-500" />
                <span className="font-mono font-bold text-foreground">
                  {phoneInput || savedPhone || "No phone linked"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingPhone(!editingPhone)}
                className="text-primary font-bold hover:underline"
              >
                {editingPhone ? "Done" : "Change"}
              </button>
            </div>

            {editingPhone && (
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="07XX XXX XXX"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs font-bold text-foreground outline-none focus:border-primary"
              />
            )}

            {/* Submit Trigger Button */}
            <button
              onClick={handleExecuteCashier}
              disabled={isProcessing}
              className={cn(
                "w-full h-11 rounded-xl text-white font-black text-sm transition-all cursor-pointer shadow-sm",
                actionTab === "deposit"
                  ? "bg-emerald-500 hover:bg-emerald-600 shadow-[0_3px_0_0_#059669]"
                  : "bg-rose-500 hover:bg-rose-600 shadow-[0_3px_0_0_#e11d48]",
                isProcessing && "opacity-75 cursor-not-allowed"
              )}
            >
              {isProcessing
                ? "Processing..."
                : actionTab === "deposit"
                ? `Deposit ${fmtKES(amount)} via M-Pesa STK`
                : `Withdraw ${fmtKES(amount)} to M-Pesa`}
            </button>
          </div>
        )}
      </div>

      {/* Activity Filter Pills */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Activity Timeline
          </h2>
          <div className="flex items-center gap-1">
            {(["all", "deposit", "withdraw", "bets"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize transition-all cursor-pointer",
                  filterType === t
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Filtered Timeline List */}
        {filteredActivity.length === 0 ? (
          <div className="rounded-2xl border border-border/80 bg-card p-6 text-center text-xs text-muted-foreground">
            No activity records match this filter.
          </div>
        ) : (
          <div className="divide-y divide-border/60 rounded-2xl border border-border/80 bg-card overflow-hidden">
            {filteredActivity.slice(0, 15).map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-3.5 text-xs">
                <div>
                  <span
                    className={cn(
                      "font-bold uppercase text-[10px] px-2 py-0.5 rounded-md",
                      item.type === "deposit"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : item.type === "withdraw"
                        ? "bg-sky-500/10 text-sky-500"
                        : "bg-amber-500/10 text-amber-500"
                    )}
                  >
                    {item.type}
                  </span>
                  <p className="text-[11px] font-semibold text-foreground mt-1 line-clamp-1">
                    {item.label}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {new Date(item.at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={cn(
                      "font-mono font-bold text-sm",
                      item.isCredit ? "text-emerald-500" : "text-foreground"
                    )}
                  >
                    {item.isCredit ? "+" : "−"}
                    {fmtKES(item.amount)}
                  </span>
                  <p className="text-[10px] text-muted-foreground font-mono truncate max-w-[100px]">
                    {item.ref}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

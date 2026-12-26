import { useState, useEffect } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import {
  ArrowLeft,
  Smartphone,
  ShieldCheck,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { Odometer } from "@/components/polka/Odometer";
import { normalizePhone } from "@/lib/trading-rules";
import { startDeposit, startWithdrawal, checkCashier } from "@/lib/cashier.functions";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { triggerAlertsPrompt } from "@/components/polka/AlertsPrompt";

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
  const [filterType, setFilterType] = useState<"all" | "deposit" | "withdraw" | "bets" | "won">("all");
  const [showAllActivity, setShowAllActivity] = useState(false);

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
    toast.success("M-Pesa number saved");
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
        if (res?.id) {
          toast.success("STK prompt sent! Enter your M-Pesa PIN on your phone.");
          triggerAlertsPrompt();
          recordCashierTx({
            kind: "deposit",
            amount,
            at: Date.now(),
            receipt: res.reference || "STK Pending",
            status: "pending",
          });

          // Poll in background for automatic balance credit once M-Pesa PIN is entered
          let attempts = 0;
          const pollTimer = setInterval(async () => {
            attempts++;
            if (attempts > 20) {
              clearInterval(pollTimer);
              return;
            }
            try {
              const chk = await checkCashier({ data: { id: res.id } });
              const s = (chk?.status ?? "").toLowerCase();
              if (s === "completed" || s === "success") {
                clearInterval(pollTimer);
                adjustBalance(amount);
                toast.success(`Deposit of ${fmtKES(amount)} confirmed!`);
              } else if (s === "failed" || s === "cancelled") {
                clearInterval(pollTimer);
              }
            } catch {
              // silent poll fallback
            }
          }, 3000);
        } else {
          toast.error("Could not initiate deposit. Please try again.");
        }
      } else {
        if (amount > balance) {
          toast.error("Amount exceeds available balance");
          setIsProcessing(false);
          return;
        }
        toast.info("Initiating instant M-Pesa B2C payout...");
        const res = await startWithdrawal({ data: { amount, phone: activePhone } });
        if (res?.id) {
          adjustBalance(-amount);
          const isDone = res.autoDispatched;
          recordCashierTx({
            kind: "withdraw",
            amount,
            at: Date.now(),
            receipt: isDone ? "B2C Paid" : "Pending Review",
            status: isDone ? "completed" : "pending",
          });
          if (isDone) {
            toast.success(`Sent ${fmtKES(amount)} instantly to your M-Pesa!`);
          } else {
            toast.info(`Withdrawal of ${fmtKES(amount)} submitted for instant review.`);
          }
        } else {
          toast.error("Could not initiate withdrawal. Please try again.");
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

  // Combined activity feed including Won stakes
  const combinedActivity = [
    ...cashierLog.map((c) => ({
      type: c.kind as "deposit" | "withdraw",
      label: c.kind === "deposit" ? "M-Pesa Deposit" : "M-Pesa Payout",
      amount: c.amount,
      at: c.at,
      ref: c.receipt || (c.status === "completed" ? "Completed" : "Confirmed"),
      isCredit: c.kind === "deposit",
    })),
    ...positions.map((p) => ({
      type: "bets" as const,
      label: `Stake: ${p.title}`,
      amount: p.stake,
      at: p.placedAt || Date.now(),
      ref: `${p.outcome} · ${p.multiplier ? p.multiplier.toFixed(2) + "x" : ""}`,
      isCredit: false,
    })),
    ...positions
      .filter((p) => p.status === "won")
      .map((p) => ({
        type: "won" as const,
        label: `Won: ${p.title}`,
        amount: p.payout ?? p.stake * (p.multiplier ?? 1),
        at: p.settledAt || p.placedAt || Date.now(),
        ref: `Won · ${p.outcome}`,
        isCredit: true,
      })),
  ].sort((a, b) => b.at - a.at);

  const filteredActivity =
    filterType === "all"
      ? combinedActivity
      : combinedActivity.filter((item) => item.type === filterType);

  const displayedActivity = showAllActivity ? filteredActivity : filteredActivity.slice(0, 5);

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

      {/* Balance Showcase */}
      <div className="py-2 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            Available balance
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
            <ShieldCheck className="size-3.5" />
            <span>Instant M-Pesa</span>
          </span>
        </div>

        <div>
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
            <p className="text-xs text-rose-500 font-semibold mt-1">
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
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            onClick={() => setActionTab(actionTab === "deposit" ? "none" : "deposit")}
            className={cn(
              "flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-bold text-sm sm:text-base shadow-[0_4px_0_0_#059669] active:shadow-[0_1px_0_0_#059669] transition-all cursor-pointer",
              isLowBalance && "animate-[bounce_2s_infinite] ring-4 ring-emerald-500/20"
            )}
          >
            <ArrowDownLeft className="size-4" />
            <span>Deposit</span>
          </button>

          <button
            onClick={() => setActionTab(actionTab === "withdraw" ? "none" : "withdraw")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 active:translate-y-0.5 text-white font-bold text-sm sm:text-base shadow-[0_4px_0_0_#e11d48] active:shadow-[0_1px_0_0_#e11d48] transition-all cursor-pointer"
          >
            <ArrowUpRight className="size-4" />
            <span>Withdraw</span>
          </button>
        </div>

        {/* Inline Drawer when Deposit or Withdraw is clicked */}
        {actionTab !== "none" && (
          <div className="pt-2 space-y-3 animate-in fade-in-50 duration-150">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-foreground">
                {actionTab === "deposit" ? "Quick deposit (M-Pesa STK)" : "Instant withdrawal (M-Pesa B2C)"}
              </span>
              <span className="text-muted-foreground font-mono">Min KES 20</span>
            </div>

            {/* Quick Amount Pills */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[20, 50, 100, 250, 500, 1000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val)}
                  className={cn(
                    "rounded-lg border py-2 text-xs font-semibold transition-all cursor-pointer",
                    amount === val
                      ? "border-primary bg-primary text-primary-foreground font-bold shadow-xs"
                      : "border-border bg-background text-foreground hover:border-primary/50"
                  )}
                >
                  KES {val}
                </button>
              ))}
            </div>

            {/* Custom Amount Field */}
            <div>
              <label className="text-[11px] font-medium text-muted-foreground">Amount (KES)</label>
              <input
                type="number"
                min="20"
                step="1"
                value={amount}
                onChange={(e) => setAmount(Math.max(20, Number(e.target.value)))}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm font-bold text-foreground outline-none focus:border-primary"
              />
            </div>

            {/* Linked Phone Row */}
            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/20 p-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Smartphone className="size-4 text-emerald-500" />
                <span className="font-mono font-semibold text-foreground">
                  {phoneInput || savedPhone || "No phone linked"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (editingPhone) handleSavePhone();
                  else setEditingPhone(true);
                }}
                className="text-primary font-semibold hover:underline"
              >
                {editingPhone ? "Save" : "Change"}
              </button>
            </div>

            {editingPhone && (
              <input
                type="tel"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="07XX XXX XXX"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-xs font-semibold text-foreground outline-none focus:border-primary"
              />
            )}

            {/* Submit Button */}
            <button
              onClick={handleExecuteCashier}
              disabled={isProcessing}
              className={cn(
                "w-full h-11 rounded-xl text-white font-bold text-sm transition-all cursor-pointer shadow-sm",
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

      {/* Activity Timeline Section */}
      <div className="pt-2 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-muted-foreground">
            Activity timeline
          </h2>
          <div className="flex items-center gap-1 overflow-x-auto">
            {(["all", "deposit", "withdraw", "bets", "won"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setFilterType(t);
                  setShowAllActivity(false);
                }}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition-all cursor-pointer",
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

        {/* Activity Items List */}
        {filteredActivity.length === 0 ? (
          <div className="rounded-xl border border-border/50 py-8 text-center text-xs text-muted-foreground">
            No activity records match this filter.
          </div>
        ) : (
          <div className="divide-y divide-border/40 rounded-xl border border-border/50 overflow-hidden">
            {displayedActivity.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-3.5 text-xs">
                <div>
                  <span
                    className={cn(
                      "font-semibold text-[10px] px-2 py-0.5 rounded-md",
                      item.type === "deposit"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : item.type === "withdraw"
                        ? "bg-sky-500/10 text-sky-500"
                        : item.type === "won"
                        ? "bg-emerald-500/10 text-emerald-500 font-bold"
                        : "bg-amber-500/10 text-amber-500"
                    )}
                  >
                    {item.type}
                  </span>
                  <p className="text-[11px] font-medium text-foreground mt-1 line-clamp-1">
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
                  <p className="text-[10px] text-muted-foreground font-mono truncate max-w-[110px]">
                    {item.ref}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* View more / Show less toggle */}
        {filteredActivity.length > 5 && (
          <div className="text-center pt-1">
            <button
              onClick={() => setShowAllActivity(!showAllActivity)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <span>{showAllActivity ? "Show less" : `View more (${filteredActivity.length - 5} more)`}</span>
              {showAllActivity ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

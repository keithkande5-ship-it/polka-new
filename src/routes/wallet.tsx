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
  Sparkles,
  RefreshCw,
  Coins,
  Settings,
  Pencil,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { Odometer } from "@/components/polka/Odometer";
import { normalizePhone } from "@/lib/trading-rules";
import { toast } from "sonner";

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

function WalletPage() {
  const router = useRouter();
  const { balance, openCashier, user, updateProfile, cashierLog } = useStore();
  const [currency, setCurrency] = useState<"KES" | "USD">("KES");
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");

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

  // 1 USD ≈ 129 KES
  const displayBalance =
    currency === "USD" ? `$${(balance / 129).toFixed(2)} USD` : fmtKES(balance, 2);

  return (
    <div className="mx-auto max-w-xl px-4 py-6 space-y-6 pb-24 md:pb-12">
      {/* Top Header Row */}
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
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
              currency === "KES"
                ? "bg-background text-foreground shadow-xs font-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            KES 🇰🇪
          </button>
          <button
            onClick={() => setCurrency("USD")}
            className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
              currency === "USD"
                ? "bg-background text-foreground shadow-xs font-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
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

        {/* Big Green Odometer Numbers */}
        <div className="py-2">
          <div className="text-3xl sm:text-4xl font-black font-mono text-emerald-500 tracking-tight">
            {currency === "USD" ? (
              displayBalance
            ) : (
              <Odometer value={balance} format={(v) => fmtKES(v, 2)} />
            )}
          </div>
          {currency === "USD" && (
            <p className="text-xs text-muted-foreground font-mono mt-1">
              ≈ {fmtKES(balance, 2)} (1 USD = 129 KES)
            </p>
          )}
        </div>

        {/* Chunky Action Buttons (Duolingo-style clickables) */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          {/* Green Chunky Deposit Button */}
          <button
            onClick={() => openCashier("deposit")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-black text-sm sm:text-base shadow-[0_4px_0_0_#059669] active:shadow-[0_1px_0_0_#059669] transition-all cursor-pointer"
          >
            <ArrowDownLeft className="size-4" />
            <span>Deposit</span>
          </button>

          {/* Red Chunky Withdraw Button */}
          <button
            onClick={() => openCashier("withdraw")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 active:translate-y-0.5 text-white font-black text-sm sm:text-base shadow-[0_4px_0_0_#e11d48] active:shadow-[0_1px_0_0_#e11d48] transition-all cursor-pointer"
          >
            <ArrowUpRight className="size-4" />
            <span>Withdraw</span>
          </button>
        </div>
      </div>

      {/* Linked M-Pesa Account Card */}
      <div className="rounded-2xl border border-border/80 bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* Official M-Pesa Brand Mark Badge */}
            <div className="grid size-9 place-items-center rounded-xl bg-[#00A859]/15 text-[#00A859] font-black text-xs">
              <Smartphone className="size-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">Safaricom M-Pesa</p>
              <p className="text-[11px] text-muted-foreground">Official Instant Settlement</p>
            </div>
          </div>

          <button
            onClick={() => setEditingPhone(!editingPhone)}
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
          >
            <Pencil className="size-3" />
            <span>{editingPhone ? "Cancel" : "Edit Number"}</span>
          </button>
        </div>

        {editingPhone ? (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="07XX XXX XXX"
              className="flex-1 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs font-mono font-bold text-foreground outline-none focus:border-primary"
            />
            <button
              onClick={handleSavePhone}
              className="rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground hover:bg-primary/90 transition-all cursor-pointer"
            >
              Save
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl bg-muted/40 px-3 py-2 text-xs font-mono">
            <span className="text-muted-foreground">Linked Number:</span>
            <span className="font-bold text-foreground">
              {savedPhone ? savedPhone : "No phone linked (prompted on deposit)"}
            </span>
          </div>
        )}
      </div>

      {/* Future Multi-Asset & Crypto Preview Card */}
      <div className="rounded-2xl border border-dashed border-border/80 bg-card/60 p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="size-4 text-amber-500" />
            <span className="text-xs font-bold text-foreground">Crypto & USDT Gateway</span>
          </div>
          <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-500">
            Coming Soon
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Direct on-chain USDT/BTC deposits and withdrawals for international and crypto traders will be introduced here.
        </p>
      </div>

      {/* Cashier Activity History Log */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
          Recent Cashier Activity
        </h2>
        {cashierLog.length === 0 ? (
          <div className="rounded-2xl border border-border/80 bg-card p-6 text-center text-xs text-muted-foreground">
            No transactions recorded yet. Deposits and withdrawals will appear here.
          </div>
        ) : (
          <div className="divide-y divide-border/60 rounded-2xl border border-border/80 bg-card overflow-hidden">
            {cashierLog.slice(0, 15).map((tx, idx) => (
              <div key={idx} className="flex items-center justify-between p-3.5 text-xs">
                <div>
                  <span
                    className={`font-bold uppercase text-[10px] px-2 py-0.5 rounded-md ${
                      tx.kind === "deposit"
                        ? "bg-emerald-500/10 text-emerald-500"
                        : "bg-sky-500/10 text-sky-500"
                    }`}
                  >
                    {tx.kind}
                  </span>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    {new Date(tx.at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-foreground">
                    {fmtKES(tx.amount)}
                  </span>
                  <p className="text-[10px] text-muted-foreground font-mono">
                    {tx.receipt || "Confirmed"}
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

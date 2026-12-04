import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Trophy, Flame, Coins, ArrowLeft, CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const SKIP_CONFIRM_KEY = "polka_derby_skip_confirm";

export const Route = createFileRoute("/derby")({
  head: () => ({
    meta: [
      { title: "Crypto Combo Derby Room | Polka Kenya" },
      { name: "description", content: "Compete in live crypto data derbies. Pick your 3-coin squad and win the prize pool." },
      { property: "og:title", content: "Crypto Combo Derby | Polka" },
    ],
  }),
  component: DerbyRoom,
});

const AVAILABLE_COINS = [
  { sym: "BTC", name: "Bitcoin", icon: "₿", change: "+3.4%" },
  { sym: "ETH", name: "Ethereum", icon: "Ξ", change: "+5.1%" },
  { sym: "SOL", name: "Solana", icon: "◎", change: "+11.8%" },
  { sym: "BNB", name: "BNB Chain", icon: "✦", change: "+2.0%" },
  { sym: "DOGE", name: "Dogecoin", icon: "Ð", change: "+8.4%" },
  { sym: "XRP", name: "Ripple", icon: "✕", change: "-0.5%" },
];

function DerbyRoom() {
  const { balance, adjustBalance, openCashier } = useStore();
  const [selectedCoins, setSelectedCoins] = useState<string[]>(["BTC", "ETH", "SOL"]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [doNotRemind, setDoNotRemind] = useState(false);
  const [joined, setJoined] = useState(false);

  const toggleCoin = (sym: string) => {
    if (selectedCoins.includes(sym)) {
      if (selectedCoins.length > 1) {
        setSelectedCoins(selectedCoins.filter((c) => c !== sym));
      }
    } else {
      if (selectedCoins.length < 3) {
        setSelectedCoins([...selectedCoins, sym]);
      } else {
        toast.info("Combo capped at 3 coins. Tap a selected coin to swap.");
      }
    }
  };

  const handleJoinClick = () => {
    if (balance < 100) {
      toast.error("Insufficient balance. Please deposit at least KES 100 via M-Pesa.");
      openCashier("deposit");
      return;
    }

    const skipConfirm = localStorage.getItem(SKIP_CONFIRM_KEY) === "true";
    if (skipConfirm) {
      executeWalletCut();
    } else {
      setConfirmOpen(true);
    }
  };

  const executeWalletCut = () => {
    if (doNotRemind) {
      localStorage.setItem(SKIP_CONFIRM_KEY, "true");
    }
    adjustBalance(-100);
    setJoined(true);
    setConfirmOpen(false);
    toast.success("Joined Derby! KES 100 deducted from your balance. Good luck!");
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      {/* Header Back Link */}
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          <span>Back to Markets</span>
        </Link>
        <div className="flex items-center gap-2 rounded-xl bg-secondary/80 px-3 py-1.5 text-xs font-bold">
          <span>Wallet:</span>
          <span className="text-primary font-mono">{fmtKES(balance)}</span>
        </div>
      </div>

      {/* Hero Visual Card */}
      <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/10 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-3 py-0.5 text-xs font-bold text-primary">
              <Flame className="size-3.5" />
              <span>ROUND #142 LIVE</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-foreground">
              Crypto Combo Derby Room
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Select your 3-coin combo. The highest percentage gainers over the 15m round take the purse.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-card/80 p-4 text-center min-w-[150px]">
            <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Prize Purse</span>
            <div className="text-xl sm:text-2xl font-black text-primary">KES 25,000</div>
            <span className="text-[10px] text-muted-foreground">Top 3 Combos Paid</span>
          </div>
        </div>
      </div>

      {/* 3-Coin Selector Box */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-foreground">Build Your 3-Coin Squad</h3>
            <p className="text-xs text-muted-foreground">Select exactly 3 tokens ({selectedCoins.length}/3 selected)</p>
          </div>
          <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-extrabold text-primary">
            KES 100 Entry
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {AVAILABLE_COINS.map((c) => {
            const isSelected = selectedCoins.includes(c.sym);
            return (
              <button
                key={c.sym}
                type="button"
                onClick={() => toggleCoin(c.sym)}
                className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                  isSelected
                    ? "border-primary bg-primary/10 ring-1 ring-primary"
                    : "border-border bg-secondary/40 hover:bg-secondary"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-background text-sm font-bold">
                    {c.icon}
                  </span>
                  <div>
                    <div className="font-bold text-xs text-foreground">{c.sym}</div>
                    <div className="text-[10px] text-muted-foreground">{c.name}</div>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-500 font-mono">{c.change}</span>
              </button>
            );
          })}
        </div>

        {/* Join CTA */}
        <div className="pt-2">
          {joined ? (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-emerald-600 font-bold text-sm">
              <CheckCircle2 className="size-5" />
              <span>You have entered this round! Ranking starts when timer hits 0m.</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={selectedCoins.length !== 3}
              onClick={handleJoinClick}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow-md hover:opacity-95 transition-all disabled:opacity-50"
            >
              <Coins className="size-4" />
              <span>Join Competition (KES 100)</span>
            </button>
          )}
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogTitle className="text-base font-bold">Confirm Derby Entry</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Entry fee will be deducted directly from your Polka wallet balance.
          </DialogDescription>

          <div className="my-3 space-y-2 rounded-xl border border-border bg-secondary/50 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Entry Fee:</span>
              <strong className="text-foreground">KES 100</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Your Balance After:</span>
              <strong className="text-primary">{fmtKES(Math.max(0, balance - 100))}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Selected Squad:</span>
              <strong className="text-foreground">{selectedCoins.join(" + ")}</strong>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={doNotRemind}
              onChange={(e) => setDoNotRemind(e.target.checked)}
              className="size-3.5 rounded border-input"
            />
            <span>Do not remind me again (1-click entry)</span>
          </label>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="flex-1 rounded-xl border border-border py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={executeWalletCut}
              className="flex-1 rounded-xl bg-primary py-2 text-xs font-bold text-primary-foreground shadow-sm"
            >
              Confirm & Enter
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

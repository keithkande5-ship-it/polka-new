import { useState } from "react";
import { ResponsiveModal } from "./Countdown";
import { Coins, Flame, ArrowRight, CheckCircle2, Trophy, Share2 } from "lucide-react";
import { toast } from "sonner";

const TUTORIAL_STORAGE_KEY = "polka_derby_tutorial_seen";

export function ComboDerbyCard() {
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleCardClick = () => {
    const skip = localStorage.getItem(TUTORIAL_STORAGE_KEY) === "true";
    if (skip) {
      toast.info("Opening Crypto Combo Derby Room (KES 25,000 purse)...");
      return;
    }
    setStep(1);
    setModalOpen(true);
  };

  const handleComplete = () => {
    if (dontShowAgain) {
      localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
    }
    setModalOpen(false);
    toast.success("Ready! Enter your 3-coin combo in the derby room.");
  };

  const handleShare = () => {
    if (navigator.share) {
      void navigator.share({
        title: "Polka Crypto Combo Derby",
        text: "Join the KES 25,000 Crypto Combo Derby! Pick 3 coins and win the purse.",
        url: window.location.origin,
      });
    } else {
      void navigator.clipboard.writeText(window.location.origin);
      toast.success("Derby link copied to clipboard!");
    }
  };

  return (
    <>
      <div
        onClick={handleCardClick}
        className="group relative flex flex-col justify-between rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card to-primary/10 p-3.5 transition-all hover:border-primary/60 min-h-[160px] cursor-pointer shadow-sm overflow-hidden"
      >
        {/* Shimmer Tag Badge */}
        <div className="absolute -top-2.5 left-3.5 z-10 flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-primary-foreground shadow-sm overflow-hidden pointer-events-none">
          <span className="absolute inset-0 -translate-x-full animate-[shimmer_2.5s_infinite] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          <Flame className="size-3" />
          <span>COMBO DERBY · KES 25,000</span>
        </div>

        {/* Card Header & Artwork */}
        <div className="pt-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-[clamp(0.95rem,3vw,1.1rem)] font-bold text-foreground leading-tight group-hover:text-primary transition-colors">
                Crypto Combo Cup
              </h2>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground font-medium">
                Pick your 3-coin combo & win the KES 25,000 community purse
              </p>
            </div>
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Trophy className="size-5" />
            </div>
          </div>

          {/* 3-Coin Glowing Tokens Preview */}
          <div className="mt-2.5 flex items-center gap-2">
            {[
              { sym: "BTC", gain: "+4.2%", color: "text-amber-500 bg-amber-500/10 border-amber-500/30" },
              { sym: "ETH", gain: "+6.8%", color: "text-indigo-500 bg-indigo-500/10 border-indigo-500/30" },
              { sym: "SOL", gain: "+12.1%", color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/30" },
            ].map((c) => (
              <span
                key={c.sym}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${c.color}`}
              >
                <span>{c.sym}</span>
                <span className="text-[10px] opacity-80">{c.gain}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Footer & CTA */}
        <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-2.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
            <span className="inline-block size-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>14m left</span>
            <span>·</span>
            <span>KES 100 entry</span>
          </div>

          <button
            type="button"
            className="flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm transition-transform group-hover:scale-105"
          >
            <span>Enter Derby</span>
            <ArrowRight className="size-3" />
          </button>
        </div>
      </div>

      {/* 3-Step Interactive Tutorial Modal / Mobile Drawer */}
      <ResponsiveModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="How to Play Crypto Combo Derby"
        description="Step-by-step guide to entering and winning community data derbies"
      >
        <div className="space-y-4 py-2">
          {/* Step Progress Pills */}
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all ${
                  step === s ? "bg-primary" : step > s ? "bg-primary/50" : "bg-muted"
                }`}
              />
            ))}
          </div>

          {/* Step 1 */}
          {step === 1 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-primary">
                <Coins className="size-5" />
                <h3 className="font-bold text-sm text-foreground">Step 1: Pick Your 3-Coin Combo</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Choose any 3 coins (e.g. Bitcoin, Ethereum, Solana) you believe will gain the highest momentum over the 15-minute round.
              </p>
              <div className="rounded-xl border border-border bg-card p-3 text-xs text-foreground space-y-1">
                <div className="font-semibold text-primary">Live Combo Points Formula:</div>
                <div className="text-muted-foreground">Points = (% Price Gain × Multiplier) summed across all 3 selected coins.</div>
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-primary">
                <CheckCircle2 className="size-5" />
                <h3 className="font-bold text-sm text-foreground">Step 2: Enter with KES 100</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Every competitor contributes KES 100 into the prize pool. The higher the number of participants, the bigger the community purse grows.
              </p>
              <div className="rounded-xl border border-border bg-card p-3 text-xs space-y-1">
                <div className="flex justify-between font-medium">
                  <span className="text-muted-foreground">Current Community Purse:</span>
                  <span className="font-bold text-foreground">KES 25,000</span>
                </div>
                <div className="flex justify-between font-medium">
                  <span className="text-muted-foreground">Entry Fee:</span>
                  <span className="font-bold text-primary">KES 100</span>
                </div>
              </div>
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-primary">
                <Trophy className="size-5" />
                <h3 className="font-bold text-sm text-foreground">Step 3: Top 3 Win & Instant Cashout</h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                When the 15-minute timer expires, final oracle snapshots determine the leaderboard. The top 3 combos win instant payouts!
              </p>
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2">
                  <div className="font-extrabold text-amber-500">1st Place</div>
                  <div className="text-foreground font-bold">50%</div>
                </div>
                <div className="rounded-lg border border-slate-400/40 bg-slate-400/10 p-2">
                  <div className="font-extrabold text-slate-400">2nd Place</div>
                  <div className="text-foreground font-bold">30%</div>
                </div>
                <div className="rounded-lg border border-amber-700/40 bg-amber-700/10 p-2">
                  <div className="font-extrabold text-amber-700">3rd Place</div>
                  <div className="text-foreground font-bold">20%</div>
                </div>
              </div>
            </div>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-between pt-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <Share2 className="size-3.5" />
                <span>Invite Friends</span>
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="flex items-center gap-1 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
              >
                <span>Next</span>
                <ArrowRight className="size-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleComplete}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
              >
                Enter Derby Room
              </button>
            )}
          </div>

          {/* Don't show again toggle */}
          <div className="border-t border-border/40 pt-2">
            <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="size-3.5 rounded border-input"
              />
              <span>Don't show this tutorial next time</span>
            </label>
          </div>
        </div>
      </ResponsiveModal>
    </>
  );
}

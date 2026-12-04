import { useState, useEffect } from "react";
import { ResponsiveModal } from "./Countdown";
import { Coins, Flame, ArrowRight, CheckCircle2, Trophy, Share2 } from "lucide-react";
import { toast } from "sonner";

const TUTORIAL_STORAGE_KEY = "polka_derby_tutorial_seen";

export function ComboDerbyCard({
  slides = [
    {
      title: "Crypto Combo Cup",
      subtitle: "Pick your 3-coin combo & win the KES 25,000 community purse",
      purse: "KES 25,000",
      entry: "KES 100",
      timeLeft: "14m left",
      img: "",
    },
  ],
}: {
  slides?: Array<{
    title: string;
    subtitle: string;
    purse: string;
    entry: string;
    timeLeft: string;
    img?: string;
  }>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Auto-slide carousel if multiple illustrations are provided
  useEffect(() => {
    if (!slides || slides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [slides?.length]);

  const active = (slides && slides[currentSlide]) ?? (slides && slides[0]) ?? {
    title: "Crypto Combo Cup",
    subtitle: "Pick your 3-coin combo & win the KES 25,000 community purse",
    purse: "KES 25,000",
    entry: "KES 100",
    timeLeft: "14m left",
    img: "",
  };

  const handleCardClick = () => {
    if (typeof window !== "undefined") {
      const skip = localStorage.getItem(TUTORIAL_STORAGE_KEY) === "true";
      if (skip) {
        window.location.href = "/derby";
        return;
      }
    }
    setStep(1);
    setModalOpen(true);
  };

  const handleShare = () => {
    const url = typeof window !== "undefined" ? window.location.origin + "/derby" : "https://polka.co.ke/derby";
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({
        title: "Crypto Combo Derby on Polka",
        text: "Join the Crypto Combo Derby and compete for the KES 25,000 purse on Polka!",
        url,
      }).catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url);
      toast.success("Derby link copied to clipboard!");
    }
  };

  const handleComplete = () => {
    if (dontShowAgain && typeof localStorage !== "undefined") {
      try {
        localStorage.setItem(TUTORIAL_STORAGE_KEY, "true");
      } catch {}
    }
    setModalOpen(false);
    if (typeof window !== "undefined") {
      window.location.href = "/derby";
    }
  };


  return (
    <>
      <div
        onClick={handleCardClick}
        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border/80 bg-card p-4 transition-all hover:border-primary/60 hover:shadow-md cursor-pointer"
        style={{ minHeight: "170px" }}
      >
        {/* Shimmer Badge */}
        <div className="absolute top-3 left-3.5 z-10 flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary-foreground shadow-sm">
          <Flame className="size-3" />
          <span>COMBO DERBY · {active.purse}</span>
        </div>

        {/* Optional Custom Vector Artwork (Background/Right Hugging) */}
        {active.img ? (
          <div className="absolute inset-0 z-0">
            <img
              src={active.img}
              alt={active.title}
              className="h-full w-full object-cover object-right opacity-90 transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-card via-card/80 to-transparent" />
          </div>
        ) : null}

        {/* Content */}
        <div className="relative z-10 pt-6">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="text-[clamp(1rem,3vw,1.15rem)] font-bold text-foreground leading-tight group-hover:text-primary transition-colors">
                {active.title}
              </h2>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground font-medium max-w-[280px]">
                {active.subtitle}
              </p>
            </div>
            {!active.img && (
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Trophy className="size-5" />
              </div>
            )}
          </div>

          {/* Tokens Preview */}
          <div className="mt-3 flex items-center gap-2">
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

        {/* Footer */}
        <div className="relative z-10 mt-3 flex items-center justify-between border-t border-border/40 pt-2.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-muted-foreground">
            <span className="inline-block size-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{active.timeLeft}</span>
            <span>·</span>
            <span>{active.entry} entry</span>
          </div>

          {/* Slide Indicators if multi-image carousel */}
          {slides.length > 1 && (
            <div className="flex items-center gap-1">
              {slides.map((_, i) => (
                <span
                  key={i}
                  className={`size-1.5 rounded-full transition-all ${
                    i === currentSlide ? "w-3 bg-primary" : "bg-muted-foreground/30"
                  }`}
                />
              ))}
            </div>
          )}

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

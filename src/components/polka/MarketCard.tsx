import { useState, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  fmtCompact,
  fmtOutcome,
  toMultiplier,
  useMarket,
  type Market,
  type Outcome,
} from "@/lib/markets";
import { useStore } from "@/lib/store";
import { Thumb } from "./ui";
import { Odometer } from "./Odometer";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertCircle, Lock } from "lucide-react";

const CANDIDATE_COLORS = [
  "#2563EB", // Blue
  "#16A34A", // Emerald
  "#DC2626", // Red
  "#D97706", // Amber
  "#9333EA", // Purple
  "#0891B2", // Cyan
];

function CardCountdown({ closesAt, label }: { closesAt: number; label?: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const diffMs = closesAt - now;
  if (diffMs <= 0) return <span>{label ?? "Ended"}</span>;

  const totalSec = Math.floor(diffMs / 1000);
  const totalMin = Math.floor(totalSec / 60);
  const totalHrs = Math.floor(totalMin / 60);
  const totalDays = Math.floor(totalHrs / 24);

  // Over 1 hour: calm relative format
  if (totalDays >= 30) {
    const months = Math.floor(totalDays / 30);
    return <span>{months} {months === 1 ? "month" : "months"}</span>;
  }
  if (totalDays > 0) {
    return <span>{totalDays} {totalDays === 1 ? "day" : "days"}</span>;
  }
  if (totalHrs > 0) {
    return <span>{totalHrs} {totalHrs === 1 ? "hr" : "hrs"}</span>;
  }

  // Under 60 seconds: red urgent countdown with Odometer
  if (totalSec < 60) {
    return (
      <span className="flex items-center gap-1 font-bold text-no animate-pulse">
        <Odometer value={totalSec} format={(v) => `${Math.round(v)}`} />
        <span>sec remaining</span>
      </span>
    );
  }

  // Under 1 hour: urgent red "Xm Ys"
  const m = totalMin;
  const s = totalSec % 60;
  return (
    <span className="font-semibold text-no tabular">
      {m}m {s}s
    </span>
  );
}

export function MarketCard({ m: base }: { m: Market }) {
  const m = useMarket(base.id) ?? base;
  const navigate = useNavigate();
  const { oddsMode, openSlip, user, addPosition, balance, openCashier } = useStore();

  const isSettled = m.state === "settled" || m.state === "resolved";
  const isDisputed = m.state === "disputed";
  const isClosed =
    !isSettled &&
    !isDisputed &&
    (m.state === "closed" || (Boolean(m.closesAt) && m.closesAt! <= Date.now()));
  const sport = m.sport;
  const isBinary = !sport && m.outcomes.length === 2;
  const isMulti = !sport && m.outcomes.length > 2;
  const isEat = Boolean(m.eat);

  // Closing today check (within 24 hours)
  const isClosingToday =
    !isClosed &&
    !isSettled &&
    !isDisputed &&
    Boolean(m.closesAt) &&
    m.closesAt! > Date.now() &&
    m.closesAt! - Date.now() <= 24 * 60 * 60 * 1000;

  // Track if user clicked this closing-today market to stop pulsing
  const [isPulsing, setIsPulsing] = useState(() => {
    if (typeof window === "undefined") return true;
    return !localStorage.getItem(`polka_seen_closing_${m.id}`);
  });

  // Calculate market state tag (Blue: New, Yellow: Closing Today, Red: Closed, Purple: Resolved, Green: Top Vol)
  const stateTag = (() => {
    if (isSettled) {
      return {
        label: "Resolved",
        bg: "bg-purple-600 text-white",
        pulse: false,
      };
    }
    if (isClosed) {
      return {
        label: "Closed",
        bg: "bg-red-600 text-white",
        pulse: false,
      };
    }
    if (isDisputed) {
      return {
        label: "Disputed",
        bg: "bg-amber-600 text-white",
        pulse: false,
      };
    }
    if (isClosingToday) {
      return {
        label: "Closing Today",
        bg: "bg-amber-400 text-amber-950 font-black",
        pulse: isPulsing,
      };
    }
    // High Volume market
    if (m.volume >= 150000) {
      return {
        label: "#1 Vol",
        bg: "bg-emerald-600 text-white",
        pulse: false,
      };
    }
    if (m.flat === true) {
      return {
        label: "New",
        bg: "bg-blue-600 text-white",
        pulse: false,
      };
    }
    // Normal open market: show nothing to avoid visual clutter
    return null;
  })();

  // Card click: clicking anywhere (including white space) navigates to details
  const handleCardClick = (e: React.MouseEvent) => {
    // Stop pulsing if closing today
    if (isClosingToday && typeof window !== "undefined") {
      localStorage.setItem(`polka_seen_closing_${m.id}`, "true");
      setIsPulsing(false);
    }

    navigate({ to: "/market/$id", params: { id: m.id } });
  };

  // Outcome / Candidate button click
  const handleOutcomeClick = (e: React.MouseEvent, outcome: Outcome) => {
    e.preventDefault();
    e.stopPropagation();

    if (isClosed || isDisputed || isSettled) {
      navigate({ to: "/market/$id", params: { id: m.id } });
      return;
    }

    if (user?.oneClick) {
      const amount = user.quickAmounts?.[0] ?? 50;
      if (amount > balance) return openCashier("deposit", amount - balance);
      addPosition({
        marketId: m.id,
        title: m.question,
        outcome: outcome.label,
        stake: amount,
        mult: toMultiplier(outcome.prob),
      });
      return;
    }

    // Open order ticket / drawer in global store
    openSlip(m.id, outcome.id);

    // On mobile: DO NOT navigate — the drawer slides up directly over the feed!
    // On PC / Desktop: navigate to market detail page where the ticket is docked
    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    if (!isMobile) {
      navigate({
        to: "/market/$id",
        params: { id: m.id },
        search: { outcome: outcome.id },
      });
    }
  };

  return (
    <div
      onClick={handleCardClick}
      className="group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/50 min-h-[155px] cursor-pointer"
    >
      {/* Top-Left Half-Margin State Tag (Vanishes on hover/viewing) */}
      {stateTag && (
        <div
          className={cn(
            "absolute -top-2.5 left-3.5 z-10 flex items-center rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider shadow-sm transition-opacity duration-200 group-hover:opacity-0 pointer-events-none overflow-hidden",
            stateTag.bg,
            stateTag.pulse && "animate-pulse"
          )}
        >
          {/* Shimmer light bar */}
          <span className="absolute inset-0 -translate-x-full animate-[shimmer_2.5s_infinite] bg-gradient-to-r from-transparent via-white/30 to-transparent" />
          <span className="relative z-10">{stateTag.label}</span>
        </div>
      )}

      {/* 1. Top Header */}
      <div>
        <div className="flex items-start gap-2.5">
          {/* Square thumbnail for non-sports markets only */}
          {!sport && (
            <div className="shrink-0 size-10 rounded-lg overflow-hidden flex items-center justify-center">
              <Thumb m={m} />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
              {m.question}
            </span>
            <p className="mt-0.5 text-[11px] text-muted-foreground tabular">
              {sport?.kickoff
                ? `Kickoff: ${sport.kickoff}`
                : isEat
                ? `Round ${m.eat?.round ?? 1} · 60s Cycle`
                : m.social
                ? `${m.social.platform.toUpperCase()} · ${m.social.metric}`
                : `${m.category} · Ends ${m.endsLabel || "Soon"}`}
            </p>
          </div>
        </div>

             {/* Segmented Social Progress Bar */}
        {m.social && (() => {
          const pct = Math.min(100, Math.round(((m.social.current ?? 0) / (m.social.target || 1)) * 100));
          const platformColors: Record<string, string> = {
            youtube: "bg-red-500/15 text-red-500 border-red-500/30",
            tiktok: "bg-cyan-500/15 text-cyan-500 border-cyan-500/30",
            x: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
            instagram: "bg-pink-500/15 text-pink-500 border-pink-500/30",
          };
          const badgeClass = platformColors[m.social.platform] ?? "bg-primary/15 text-primary border-primary/30";

          return (
            <div className="mt-2 space-y-1.5 rounded-lg border border-border/50 bg-muted/20 p-2">
              <div className="flex items-center justify-between text-[11px] tabular">
                <span className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${badgeClass}`}>
                  {m.embedIcon && <img src={m.embedIcon} alt="" className="size-3.5 object-contain" />}
                  {m.social.platform} · {m.social.metric}
                </span>
                <span className="font-bold text-foreground">{pct}%</span>
              </div>
              {/* 5-segment progress bar */}
              <div className="grid grid-cols-5 gap-1">
                {[0, 20, 40, 60, 80].map((step, idx) => {
                  const fillRatio = Math.max(0, Math.min(1, (pct - step) / 20));
                  return (
                    <div key={idx} className="h-1.5 w-full overflow-hidden rounded-full bg-secondary/80">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        style={{ width: `${Math.round(fillRatio * 100)}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground tabular">
                <span>{Number(m.social.current ?? 0).toLocaleString()} current</span>
                <span>Goal: {Number(m.social.target).toLocaleString()}</span>
              </div>
            </div>
          );
        })()}

        {/* EAT Price Info */}
        {isEat && m.eat && (
          <div className="mt-2 flex items-center gap-1.5 text-xs font-semibold tabular">
            <span className="text-amber-500">Current: KES {m.eat.currentPrice?.toFixed(2) ?? "—"}</span>
            <span className="text-muted-foreground">/</span>
            <span className="text-emerald-500">Target: KES {m.eat.targetPrice?.toFixed(2) ?? "—"}</span>
          </div>
        )}
      </div>

          {/* 2. Middle Outcome Area */}
      <div className="my-2.5">
        {isSettled ? (
          <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-2 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Winner: {m.finalOutcome ? `${m.finalOutcome}: Won` : "Settled · Paid out"}</span>
          </div>
        ) : isDisputed ? (
          <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 border border-amber-500/30 p-2 text-xs font-semibold text-amber-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>In Dispute · AI / Oracle Review</span>
          </div>
        ) : isClosed ? (
          <div className="flex items-center gap-2 rounded-lg bg-secondary/80 border border-border p-2 text-xs font-semibold text-muted-foreground">
            <Lock className="h-4 w-4 shrink-0" />
            <span>Market Closed · Trading Disabled</span>
          </div>
        ) : isBinary ? (
          /* Binary Markets: Stacked Yes/No with 2px indicator bar and chunky buttons */
          <div className="flex flex-col gap-1.5">
            {m.outcomes.map((o, idx) => {
              const isYes = idx === 0;
              return (
                <div key={o.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={cn("h-3.5 w-0.5 rounded-full", isYes ? "bg-yes" : "bg-no")} />
                    <span className="text-xs font-medium text-foreground">{o.label}</span>
                  </div>
                  <button
                    onClick={(e) => handleOutcomeClick(e, o)}
                    className={cn(
                      "chunky-solid h-7 w-20 rounded-lg text-xs font-bold text-white transition-transform",
                      isYes ? "bg-yes hover:brightness-105" : "bg-no hover:brightness-105"
                    )}
                  >
                    <Odometer
                      value={oddsMode === "prob" ? o.prob * 100 : toMultiplier(o.prob)}
                      format={(v) => (oddsMode === "prob" ? `${Math.round(v)}%` : `${v.toFixed(2)}x`)}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        ) : sport ? (
          /* Sports Fixtures: Stacked teams with transparent crest or dot + 3 outcome buttons */
          <div className="flex flex-col gap-2">
            <div className="space-y-1.5 text-xs">
              {/* Home Team */}
              <div className="flex items-center justify-between font-medium">
                <div className="flex items-center gap-2 min-w-0">
                  {sport.homeCrest ? (
                    <img
                      src={sport.homeCrest}
                      alt={sport.home}
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                      className="h-4 w-4 shrink-0 bg-transparent object-contain"
                    />
                  ) : (
                    <span className="h-2 w-2 rounded-full shrink-0 bg-blue-500" />
                  )}
                  <span className="truncate text-foreground">{sport.home}</span>
                </div>
                <span className="text-muted-foreground font-semibold tabular">
                  {Math.round((m.outcomes[0]?.prob ?? 0.45) * 100)}%
                </span>
              </div>

              {/* Away Team */}
              <div className="flex items-center justify-between font-medium">
                <div className="flex items-center gap-2 min-w-0">
                  {sport.awayCrest ? (
                    <img
                      src={sport.awayCrest}
                      alt={sport.away}
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                      className="h-4 w-4 shrink-0 bg-transparent object-contain"
                    />
                  ) : (
                    <span className="h-2 w-2 rounded-full shrink-0 bg-red-500" />
                  )}
                  <span className="truncate text-foreground">{sport.away}</span>
                </div>
                <span className="text-muted-foreground font-semibold tabular">
                  {Math.round((m.outcomes[2]?.prob ?? m.outcomes[1]?.prob ?? 0.3) * 100)}%
                </span>
              </div>
            </div>

            {/* 3 Outcome Buttons (Team A / Draw / Team B) */}
            <div className="grid grid-cols-3 gap-1.5">
              {m.outcomes.map((o) => (
                <button
                  key={o.id}
                  onClick={(e) => handleOutcomeClick(e, o)}
                  className="chunky-solid h-7 rounded-lg bg-secondary text-secondary-foreground border border-border text-[11px] font-bold hover:bg-muted"
                >
                  <span className="truncate block px-1">
                    {o.label.split(" ")[0]} {Math.round(o.prob * 100)}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : isMulti ? (
          /* Multi-Outcome Markets: Stacked candidates with individual image or distinct colors */
          <div className="flex flex-col gap-1.5">
            {m.outcomes.slice(0, 2).map((o, idx) => (
              <div key={o.id} className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  {o.img ? (
                    <img
                      src={o.img}
                      alt={o.label}
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                      className="h-4 w-4 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: CANDIDATE_COLORS[idx % CANDIDATE_COLORS.length] }}
                    />
                  )}
                  <span className="truncate text-xs font-medium">{o.label}</span>
                </div>
                <button
                  onClick={(e) => handleOutcomeClick(e, o)}
                  className="chunky-solid h-6 w-16 rounded-md bg-secondary text-secondary-foreground border border-border text-[11px] font-bold"
                >
                  {Math.round(o.prob * 100)}%
                </button>
              </div>
            ))}
          </div>
        ) : (
          /* Default / EAT Yes/No side-by-side */
          <div className="grid grid-cols-2 gap-2">
            {m.outcomes.map((o, idx) => (
              <button
                key={o.id}
                onClick={(e) => handleOutcomeClick(e, o)}
                className={cn(
                  "chunky-solid h-7 rounded-lg text-xs font-bold text-white",
                  idx === 0 ? "bg-yes" : "bg-no"
                )}
              >
                {o.label} {Math.round(o.prob * 100)}%
              </button>
            ))}
          </div>
        )}
      </div>


      {/* 3. Card Footer */}
      <div className="flex items-center justify-between border-t border-border/40 pt-2 text-[11px] text-muted-foreground">
        <span className="font-semibold tabular">KES {fmtCompact(m.volume)} Vol</span>
        {isMulti && m.outcomes.length > 2 && (
          <Link to="/market/$id" params={{ id: m.id }} className="text-primary hover:underline">
            +{m.outcomes.length - 2} more
          </Link>
        )}
        <div className="tabular">
          {m.closesAt !== undefined ? (
            <CardCountdown closesAt={m.closesAt} label={m.endsLabel} />
          ) : (
            <span>{m.endsLabel || "—"}</span>
          )}
        </div>
      </div>
    </div>
  );
}

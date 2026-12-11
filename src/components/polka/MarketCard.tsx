import { useState, useEffect } from "react";
import { useLiveCryptoPrice } from "@/lib/crypto";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  fmtCompact,
  fmtOutcome,
  toMultiplier,
  useMarket,
  type Market,
  type Outcome,
} from "@/lib/markets";
import { lastPrice } from "@/lib/eat-markets";
import { useStore } from "@/lib/store";
import { Thumb } from "./ui";
import { Odometer } from "./Odometer";
import { cn } from "@/lib/utils";
import { CheckCircle2, AlertCircle, Lock, Shield, Users } from "lucide-react";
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
  const hasCandidateThumbnails = !sport && !m.social && m.outcomes.some((o) => Boolean(o.img));
  const isBinary = !sport && !hasCandidateThumbnails && m.outcomes.length === 2;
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
        {sport ? (
          /* Sports Header: Kickoff pill + Vol without 0-0 scores */
          <div className="flex items-center justify-between text-[11px] text-muted-foreground pb-2 border-b border-border/30">
            <span className="font-semibold text-foreground/90 tabular">
                        {sport.kickoff ? `Kickoff: ${sport.kickoff}` : "Upcoming Match"}
            </span>
            {m.volume >= 1000 && (
              <span className="tabular font-medium">KES {fmtCompact(m.volume)} Vol</span>
            )}
          </div>

        ) : (
          /* Non-sports Header: Thumbnail + Question + (Stacked Top-Right Social Metric if present) */
                   <div className="flex items-start gap-2.5">
            {!hasCandidateThumbnails && (
              <div className="shrink-0 size-10 rounded-lg overflow-hidden flex items-center justify-center bg-muted/40">
                <Thumb m={m} />
              </div>
            )}


            <div className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
                {m.question}
              </span>
             <p className="mt-0.5 text-[11px] text-muted-foreground tabular">
                {isEat
                  ? `Round ${m.eat?.round ?? 1} · 60s Cycle`
                  : m.social
                  ? `${m.social.platform.toUpperCase()} · ${m.social.metric}`
                  : m.weather
                  ? `${m.weather.city} · ${m.weather.metric.toUpperCase()}`
                  : m.music
                  ? `${m.music.platform.toUpperCase()} · ${m.music.chart}`
                  : `${m.category} · Ends ${m.endsLabel || "Soon"}`}
              </p>

            </div>

                       {/* Top-Right Clean Stacked Social Metric Count */}
            {m.social && (
              <div className="shrink-0 text-right pl-2 leading-tight">
                <div className="text-xs font-bold text-foreground tabular">
                  {fmtCompact(Number(m.social.current ?? 0))}
                </div>
                <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular">
                  / {fmtCompact(Number(m.social.target))}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
                  {m.social.metric}
                </div>
              </div>
            )}

            {/* Top-Right Weather Pulse Telemetry */}
            {m.weather && (
              <div className="shrink-0 text-right pl-2 leading-tight">
                <div className="text-xs font-bold text-foreground tabular">
                  {m.weather.current !== undefined ? `${m.weather.current}${m.weather.unit}` : "--"}
                </div>
                <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular">
                  / {m.weather.target}{m.weather.unit}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
                  {m.weather.metric}
                </div>
              </div>
            )}

            {/* Top-Right Music Chart Telemetry */}
            {m.music && (
              <div className="shrink-0 text-right pl-2 leading-tight">
                <div className="text-xs font-bold text-foreground tabular">
                  {m.music.currentRank ? `#${m.music.currentRank}` : "--"}
                </div>
                <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular">
                  GOAL #{m.music.targetRank}
                </div>
                <div className="text-[9px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">
                  {m.music.movement || "CHART"}
                </div>
                          </div>
            )}

            {/* Top-Right Clean Crypto Benchmark & Target Telemetry */}
            {(m.crypto || (m.eat && !isEat)) && (() => {
              const c = m.crypto || {
                sym: m.eat?.sym || "BTC",
                target: m.eat?.target ?? 0,
                currentPrice: m.eat?.currentPrice,
                unit: "$",
              };
            const live = useLiveCryptoPrice(c.sym, c.currentPrice);
            const cur = live ?? c.currentPrice;

              const unit = c.unit || "$";

              return (
                <div className="shrink-0 text-right pl-2 leading-tight">
                  <div className="text-xs font-bold text-foreground tabular">
                    {cur !== undefined ? `${unit}${Number(cur).toLocaleString()}` : "--"}
                  </div>
                  <div className="text-[11px] font-bold text-amber-500 tabular">
                    TGT {unit}{Number(c.target).toLocaleString()}
                  </div>
                  <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-semibold">
                    {c.sym} TARGET
                  </div>
                </div>
              );
            })()}
          </div>

        )}


        {/* Slim Progress Bar for Social Markets */}
        {m.social && (
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-secondary/80">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{
                width: `${Math.min(100, Math.round(((m.social.current ?? 0) / (m.social.target || 1)) * 100))}%`,
              }}
            />
          </div>
        )}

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
        ) : sport ? (
          /* Sports Fixtures: Clean borderless crests + Shield fallback + Odds & % buttons */
          <div className="flex flex-col gap-2.5">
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
                      className="size-5 shrink-0 bg-transparent object-contain"
                    />
                  ) : (
                    <Shield className="size-4.5 text-muted-foreground/40 shrink-0" />
                  )}
                  <span className="truncate text-foreground text-sm font-semibold">{sport.home}</span>
                </div>
                             <span className="text-muted-foreground font-semibold tabular">
                  {oddsMode === "prob"
                    ? `${Math.round((m.outcomes[0]?.prob ?? 0.45) * 100)}%`
                    : `${toMultiplier(m.outcomes[0]?.prob ?? 0.45).toFixed(2)}x`}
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
                      className="size-5 shrink-0 bg-transparent object-contain"
                    />
                  ) : (
                    <Shield className="size-4.5 text-muted-foreground/40 shrink-0" />
                  )}
                  <span className="truncate text-foreground text-sm font-semibold">{sport.away}</span>
                </div>
                <span className="text-muted-foreground font-semibold tabular">
                  {oddsMode === "prob"
                    ? `${Math.round((m.outcomes[2]?.prob ?? m.outcomes[1]?.prob ?? 0.3) * 100)}%`
                    : `${toMultiplier(m.outcomes[2]?.prob ?? m.outcomes[1]?.prob ?? 0.3).toFixed(2)}x`}
                </span>

              </div>
            </div>

                     {/* Outcome Buttons (Team A White/Grey, Draw Orange, Away Purple) */}
            <div className={cn("grid gap-1.5 max-w-sm mx-auto w-full", m.outcomes.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
              {m.outcomes.map((o, idx) => {
                const shortLabel = o.label.length > 7 ? o.label.slice(0, 6) : o.label;
                const colorClass =
                  idx === 0
                    ? "bg-zinc-100 text-foreground dark:bg-card border-border hover:bg-zinc-200 dark:hover:bg-muted"
                    : idx === 1 && m.outcomes.length === 3
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/25"
                    : "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30 hover:bg-purple-500/25";
                return (
                  <button
                    key={o.id}
                    onClick={(e) => handleOutcomeClick(e, o)}
                    className={cn(
                      "chunky-solid h-7.5 rounded-lg border text-[11px] font-bold flex items-center justify-center px-2 text-center transition-transform",
                      colorClass
                    )}
                  >
                    <span className="truncate font-semibold">{shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : m.social ? (
          /* Social Media: Compact Centered Outcome-Only Buttons */
          <div className="grid grid-cols-2 gap-2 max-w-xs mx-auto w-full">
            {m.outcomes.map((o, idx) => {
              const isYes = idx === 0;
              return (
                <button
                  key={o.id}
                  onClick={(e) => handleOutcomeClick(e, o)}
                  className={cn(
                    "chunky-solid h-7.5 rounded-lg text-xs font-bold text-white flex items-center justify-center px-2 transition-transform text-center",
                    isYes ? "bg-yes hover:brightness-105" : "bg-no hover:brightness-105"
                  )}
                >
                  <span className="font-semibold">{o.label}</span>
                </button>
              );
            })}
          </div>

        ) : isBinary ? (
          /* Standard Binary Markets: Stacked Yes/No */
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
               ) : (isMulti || hasCandidateThumbnails) ? (
          /* Multi-Outcome / Candidate Markets (Polymarket Style) */
          <div className="flex flex-col gap-2">
            {m.outcomes.slice(0, 2).map((o, idx) => {
              const isLeading = o.prob >= 0.5 || (idx === 0 && o.prob >= (m.outcomes[1]?.prob ?? 0));
              const pct = Math.round(o.prob * 100);
              return (
                <div key={o.id} className="flex items-center gap-2.5">
                  {/* Candidate Squircle Thumbnail */}
                  {hasCandidateThumbnails ? (
                    <div className="size-8 rounded-lg overflow-hidden shrink-0 bg-muted/60 border border-border/60 flex items-center justify-center">
                      {o.img ? (
                        <img
                          src={o.img}
                          alt={o.label}
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                          className="size-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-muted-foreground uppercase">
                          {o.label.slice(0, 3)}
                        </span>
                      )}
                    </div>
                  ) : o.img ? (
                    <img
                      src={o.img}
                      alt={o.label}
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                      className="size-4 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: CANDIDATE_COLORS[idx % CANDIDATE_COLORS.length] }}
                    />
                  )}

                  {/* Candidate Name & Stacked Slim Poll */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="truncate text-xs font-semibold text-foreground">{o.label}</span>
                    </div>
                    {/* Slim poll progress bar under candidate name */}
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-secondary/80">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          isLeading ? "bg-primary" : "bg-muted-foreground/35"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Percentage badge / buy button */}
                  <button
                    onClick={(e) => handleOutcomeClick(e, o)}
                    className={cn(
                      "chunky-solid h-7 min-w-[50px] rounded-lg text-xs font-bold transition-all px-2 flex items-center justify-center shrink-0",
                      isLeading
                        ? "bg-primary text-primary-foreground hover:brightness-105"
                        : "bg-secondary text-secondary-foreground border border-border text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <Odometer
                      value={oddsMode === "prob" ? pct : toMultiplier(o.prob)}
                      format={(v) => (oddsMode === "prob" ? `${Math.round(v)}%` : `${v.toFixed(2)}x`)}
                    />
                  </button>
                </div>
              );
            })}
          </div>

        ) : (
          /* Default / EAT */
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
             <div className="flex items-center gap-2.5">
          {m.volume >= 1000 && (
            <span className="font-semibold tabular">KES {fmtCompact(m.volume)} Vol</span>
          )}
          <span className="inline-flex items-center gap-1 tabular font-medium text-muted-foreground/80">
            <Users className="size-3 text-muted-foreground/60" />
            {fmtCompact(m.views || Math.max(14, Math.round(m.volume / 80)))}
          </span>
        </div>

              {(isMulti || hasCandidateThumbnails) && m.outcomes.length > 2 && (
          <Link to="/market/$id" params={{ id: m.id }} className="text-primary hover:underline">
            +{m.outcomes.length - 2} more
          </Link>
        )}
        <div className="tabular">
          {isSettled ? (
            <span className="inline-flex items-center gap-1 font-bold text-purple-600 dark:text-purple-400">
              <CheckCircle2 className="size-3.5" /> Resolved
            </span>
          ) : isClosed ? (
            <span className="inline-flex items-center gap-1 font-bold text-red-600 dark:text-red-400">
              <Lock className="size-3.5" /> Closed
            </span>
          ) : m.closesAt !== undefined ? (
            <CardCountdown closesAt={m.closesAt} label={m.endsLabel} />
          ) : (
            <span>{m.endsLabel || "—"}</span>
          )}
        </div>

      </div>
    </div>
  );
}

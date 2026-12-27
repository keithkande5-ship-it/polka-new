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
    const remHrs = totalHrs % 24;
    return <span className="tabular">{totalDays}d {remHrs}h</span>;
  }
  if (totalHrs > 0) {
    const remMins = totalMin % 60;
    return <span className="tabular">{totalHrs}h {remMins}m</span>;
  }

  // Under 2 minutes: urgent pulse with Odometer
  if (totalSec < 120) {
    return (
      <span className="flex items-center gap-1 font-bold text-no animate-pulse tabular">
        <Odometer value={totalSec} format={(v) => `${Math.floor(v / 60)}m ${String(Math.floor(v % 60)).padStart(2, "0")}s`} />
      </span>
    );
  }

    // Under 1 hour: calm minutes:seconds
  return (
    <span className="font-semibold text-no tabular">
      {totalMin}m {String(totalSec % 60).padStart(2, "0")}s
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
  const vs = m.versus;
  const hasCandidateThumbnails = !vs && !sport && !m.social && m.outcomes.some((o) => Boolean(o.img));
  const isBinary = !vs && !sport && !hasCandidateThumbnails && m.outcomes.length === 2;
  const isMulti = !vs && !sport && m.outcomes.length > 2;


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
              mult: toMultiplier(outcome.prob, undefined, m.volume, amount),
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
               {vs ? (() => {
          const isGained = (vs.mode ?? "gained") === "gained";
          const leftVal = isGained
            ? Math.max(0, Number(vs.left.current ?? 0) - Number(vs.left.start ?? 0))
            : Number(vs.left.current ?? 0);
          const rightVal = isGained
            ? Math.max(0, Number(vs.right.current ?? 0) - Number(vs.right.start ?? 0))
            : Number(vs.right.current ?? 0);
          const total = leftVal + rightVal;
          const leftPct = total > 0 ? Math.round((leftVal / total) * 100) : 50;
          const rightPct = 100 - leftPct;
          const leftColor = vs.left.color || "#E11D48";
          const rightColor = vs.right.color || "#0891B2";
          const leftOutcome = m.outcomes[0];
          const rightOutcome = m.outcomes[1];

          const leftThumb = vs.left.thumbnail || leftOutcome?.img;
          const rightThumb = vs.right.thumbnail || rightOutcome?.img;
          const platformLogo =
            vs.platform === "youtube" ? (
              <svg className="size-4 shrink-0 fill-red-600" viewBox="0 0 24 24" aria-label="YouTube"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
            ) : vs.platform === "tiktok" ? (
              <svg className="size-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-label="TikTok"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.5 6.3 6.3 0 0 0 1.86-4.49V8.9a8.18 8.18 0 0 0 4.91 1.63V7.08a4.85 4.85 0 0 1-1-.39z"/></svg>
            ) : vs.platform === "x" ? (
              <svg className="size-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-label="X"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
            ) : (
              <svg className="size-3.5 shrink-0 fill-pink-500" viewBox="0 0 24 24" aria-label="Instagram"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>
            );

          return (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 text-foreground">
                  {platformLogo}
                </span>
                <span>{m.endsLabel ? `Ends ${m.endsLabel}` : "Live"}</span>
              </div>

              <span className="line-clamp-1 text-[13px] font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
                {m.question}
              </span>

              {/* Compact split thumbnails so desktop rows stay even */}
              <div className="relative grid grid-cols-2 gap-1">
                {[
                  { side: vs.left, thumb: leftThumb, val: leftVal, color: leftColor },
                  { side: vs.right, thumb: rightThumb, val: rightVal, color: rightColor },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="relative h-[56px] overflow-hidden rounded-lg border border-border/60 bg-muted flex items-center justify-center"
                  >
                    {item.thumb ? (
                      <img
                        src={item.thumb}
                        alt={item.side.label}
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = "none";
                        }}
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="px-1.5 text-center text-[10px] font-bold text-foreground/80 line-clamp-1">
                        {item.side.label}
                      </span>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-1.5 pb-1 pt-3 text-left">
                      <div className="truncate text-[10px] font-bold text-white leading-tight">
                        {item.side.label}
                      </div>
                      <div className="text-[9px] font-semibold tabular leading-tight" style={{ color: item.color }}>
                        {isGained ? `+${fmtCompact(item.val)}` : fmtCompact(item.val)}
                      </div>
                    </div>
                  </div>
                ))}

                <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground px-1.5 py-0.5 text-[9px] font-black text-background shadow-md">
                  VS
                </div>
              </div>

              {/* Two-color poll bar */}
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-bold tabular" style={{ color: leftColor }}>{leftPct}%</span>
                <div className="flex h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full transition-all duration-500" style={{ width: `${leftPct}%`, backgroundColor: leftColor }} />
                  <div className="h-full transition-all duration-500" style={{ width: `${rightPct}%`, backgroundColor: rightColor }} />
                </div>
                <span className="text-[9px] font-bold tabular" style={{ color: rightColor }}>{rightPct}%</span>
              </div>

              {/* Two buy buttons */}
              {!isSettled && !isDisputed && !isClosed && (
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { o: leftOutcome, color: leftColor },
                    { o: rightOutcome, color: rightColor },
                  ].map(({ o, color }) =>
                    o ? (
                      <button
                        key={o.id}
                        onClick={(e) => handleOutcomeClick(e, o)}
                        style={{ backgroundColor: color }}
                        className="chunky-solid h-7 rounded-lg px-2 text-[10px] font-bold text-white flex items-center justify-between gap-1 hover:brightness-105 transition"
                      >
                        <span className="truncate">{o.label}</span>
                        <span className="shrink-0 tabular opacity-90">
                          {oddsMode === "prob"
                            ? `${Math.round(o.prob * 100)}%`
                            : `${toMultiplier(o.prob, undefined, m.volume).toFixed(2)}x`}
                        </span>
                      </button>
                    ) : null
                  )}
                </div>
              )}
            </div>
          );

        })() : sport ? (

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
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground tabular">
                {m.social ? (
                  <span className="inline-flex items-center gap-1 font-medium text-foreground/90">
                    {m.social.platform.toLowerCase() === "youtube" && (
                      <svg className="size-3.5 fill-red-600" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                    )}
                    {m.social.platform.toLowerCase() === "tiktok" && (
                      <svg className="size-3.5 fill-current" viewBox="0 0 24 24"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.5 6.3 6.3 0 0 0 1.86-4.49V8.9a8.18 8.18 0 0 0 4.91 1.63V7.08a4.85 4.85 0 0 1-1-.39z"/></svg>
                    )}
                    {(m.social.platform.toLowerCase() === "twitter" || m.social.platform.toLowerCase() === "x") && (
                      <svg className="size-3 fill-current" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                    )}
                    {m.social.platform.toLowerCase() === "instagram" && (
                      <svg className="size-3.5 fill-pink-500" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>
                    )}
                    <span>{m.social.metric}</span>
                  </span>
                ) : isEat ? (
                  <span>Round {m.eat?.round ?? 1} · 60s Cycle</span>
                ) : m.weather ? (
                  <span>{m.weather.city} · {m.weather.metric.toUpperCase()}</span>
                ) : m.music ? (
                  <span>{m.music.platform.toUpperCase()} · {m.music.chart}</span>
                ) : (
                  <span>{m.category} · Ends {m.endsLabel || "Soon"}</span>
                )}
              </div>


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
           ) : vs ? null : sport ? (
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
                   : `${toMultiplier(m.outcomes[0]?.prob ?? 0.45, undefined, m.volume).toFixed(2)}x`}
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
                    : `${toMultiplier(m.outcomes[2]?.prob ?? m.outcomes[1]?.prob ?? 0.3, undefined, m.volume).toFixed(2)}x`}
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
                      value={oddsMode === "prob" ? o.prob * 100 : toMultiplier(o.prob, undefined, m.volume)}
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
                      value={oddsMode === "prob" ? pct : toMultiplier(o.prob, undefined, m.volume)}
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
            {fmtCompact(
  m.views ||
    Math.max(
      Math.round(m.volume / 80),
      18 + ([...m.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7) % 140),
    ),
)}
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

import { useMemo } from "react";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { fmtAxisKES, niceDomain, fmtKES, fmtDateTime, fmtResolveEta, positionResolveAt, useNowTick } from "@/lib/markets";
import { useStore } from "@/lib/store";
import { StepChart } from "@/components/polka/StepChart";
import { Btn3D } from "@/components/polka/ui";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronUp, ExternalLink, Trophy, Share2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { fireConfetti } from "@/lib/confetti";
import { toast } from "sonner";

export const Route = createFileRoute("/portfolio")({
  head: () => ({
    meta: [
      { title: "Portfolio — Your positions and P&L | Polka" },
      { name: "description", content: "Track your open positions, returns and profit on Polka." },
      { property: "og:title", content: "Portfolio | Polka" },
      { property: "og:description", content: "Your positions and P&L on Polka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Portfolio,
});

function Portfolio() {
  const { positions, balance, user, openAuth } = useStore();
  const now = useNowTick(30_000);

  const open = positions.filter((p) => p.status === "open");
  const settled = positions.filter((p) => p.status === "won" || p.status === "lost");
  const pnl = settled.reduce(
    (s, p) => s + (p.status === "won" ? p.stake * p.mult - p.stake : -p.stake),
    0,
  );
    const confettiFired = useRef(false);
  useEffect(() => {
    if (!confettiFired.current && settled.some((p) => p.status === "won")) {
      confettiFired.current = true;
      fireConfetti(120);
    }
  }, [settled]);

  const handleShareWin = (p: (typeof positions)[0]) => {
    const profit = p.stake * p.mult - p.stake;
    const text = `🎉 I just won ${fmtKES(p.stake * p.mult)} (+${fmtKES(profit)} profit) on Polka predicting "${p.title}"! 🚀 Check it out: https://polka.co.ke/market/${p.marketId}`;
    if (navigator.share) {
      navigator.share({ title: "I won on Polka!", text }).catch(() => {});
    } else {
      void navigator.clipboard.writeText(text);
      toast.success("Win share link copied to clipboard!");
    }
  };

  const pnlData = useMemo(() => {
    let running = 0;
    const nowMs = Date.now();
    const sorted = positions
      .filter((p) => p.status === "won" || p.status === "lost")
      .slice()
      .sort((a, b) => (a.settledAt ?? a.placedAt ?? 0) - (b.settledAt ?? b.placedAt ?? 0));

    if (sorted.length === 0) {
      return [
        { t: nowMs - 86400000, p: 0 },
        { t: nowMs, p: 0 },
      ];
    }

    const firstTime = sorted[0]?.settledAt ?? sorted[0]?.placedAt ?? (nowMs - 86400000);
    const points = [{ t: firstTime - 3600000, p: 0 }];

    for (const p of sorted) {
      const net = p.status === "won" ? p.stake * p.mult - p.stake : -p.stake;
      running += net;
      points.push({
        t: p.settledAt ?? p.placedAt ?? nowMs,
        p: running,
      });
    }

    points.push({ t: nowMs, p: running });
    return points;
  }, [positions]);

  if (!user)
    return (
      <div className="mx-auto max-w-5xl px-5 py-12">
        <h1 className="text-2xl font-bold">Portfolio</h1>
        <p className="my-4 text-muted-foreground">Log in to view your open positions.</p>
        <Btn3D variant="primary" className="h-11 px-5" onClick={() => openAuth()}>
          Log in
        </Btn3D>
      </div>
    );
  const stats = [
    ["Cash balance", fmtKES(balance, 2), ""],
    ["In open positions", fmtKES(open.reduce((s, p) => s + p.stake, 0)), ""],
    ["Projected payout", fmtKES(open.reduce((s, p) => s + p.stake * p.mult, 0)), "text-up"],
    ["Realised P&L", `${pnl >= 0 ? "+" : "−"}${fmtKES(Math.abs(pnl))}`, pnl >= 0 ? "text-up" : "text-down"],
    ["Win rate", settled.length ? `${Math.round((settled.filter((p) => p.status === "won").length / settled.length) * 100)}%` : "—", ""],
  ];
   const PositionList = ({ rows }: { rows: typeof positions }) => {
    const [expanded, setExpanded] = useState(false);
    const visibleRows = expanded ? rows : rows.slice(0, 4);

    return (
      <div>
        {/* Mobile View: High-contrast compact cards with zero horizontal overflow */}
        <div className="divide-y divide-border/60 md:hidden">
          {visibleRows.map((p) => {
            const won = p.status === "won";
            const lost = p.status === "lost";
            const profit = lost ? -p.stake : p.stake * p.mult - p.stake;

            return (
              <div key={p.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to="/market/$id"
                    params={{ id: p.marketId }}
                    className="text-xs font-bold text-foreground hover:text-primary transition-colors line-clamp-2 leading-snug"
                  >
                    {p.title}
                  </Link>
                  <span
                    className={cn(
                      "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase",
                      p.status === "open"
                        ? "bg-primary/10 text-primary"
                                              : won
                        ? "bg-emerald-500/20 text-emerald-500 border border-emerald-500/40"
                        : lost
                        ? "bg-rose-500/15 text-rose-500 border border-rose-500/30"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {won ? "You Won! 🎉" : p.status}
                  </span>
                </div>

                {won && (
                  <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-emerald-500">
                      <Trophy className="size-3.5" />
                      <span>Payout: {fmtKES(p.stake * p.mult)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleShareWin(p)}
                      className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white shadow hover:bg-emerald-500 transition-colors"
                    >
                      <Share2 className="size-3" />
                      <span>Share Win</span>
                    </button>
                  </div>
                )}


                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2 text-center text-xs">
                  <div>
                    <span className="block text-[10px] text-muted-foreground">Pick</span>
                    <span className="font-bold text-foreground truncate block">{p.outcome}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-muted-foreground">Stake</span>
                    <span className="font-mono font-bold text-foreground">{fmtKES(p.stake)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-muted-foreground">
                      {p.status === "open" ? "Est. Payout" : "Net Profit"}
                    </span>
                    <span
                      className={cn(
                        "font-mono font-bold",
                        p.status === "open" ? "text-primary" : won ? "text-up" : lost ? "text-down" : "text-muted-foreground"
                      )}
                    >
                      {p.status === "open"
                        ? fmtKES(p.stake * p.mult)
                        : `${profit >= 0 ? "+" : "−"}${fmtKES(Math.abs(profit))}`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
                  <span>Multiplier: <strong className="text-foreground">{p.mult.toFixed(2)}x</strong></span>
                  <span>
                    {p.status === "open"
                      ? `Resolves in ${fmtResolveEta(positionResolveAt(p) - now)}`
                      : fmtDateTime(p.settledAt ?? p.placedAt ?? 0)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop View: Clean Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr className="border-b">
                <th className="px-4 py-2 font-medium">Market</th>
                <th className="px-2 py-2 font-medium">Pick</th>
                <th className="px-2 py-2 text-right font-medium">Amount</th>
                <th className="px-2 py-2 text-right font-medium">Mult</th>
                <th className="px-2 py-2 text-right font-medium">Payout</th>
                <th className="px-2 py-2 text-right font-medium">Profit</th>
                <th className="px-4 py-2 text-right font-medium">Resolves / Settled</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((p) => {
                const won = p.status === "won";
                const lost = p.status === "lost";
                const profit = lost ? -p.stake : p.stake * p.mult - p.stake;

                return (
                  <tr key={p.id} className="border-b last:border-0">
                    <td className="max-w-64 truncate px-4 py-3">
                      <Link to="/market/$id" params={{ id: p.marketId }} className="hover:text-primary hover:underline">
                        {p.title}
                      </Link>
                    </td>
                    <td className="px-2 py-3 font-medium">{p.outcome}</td>
                    <td className="num px-2 py-3 text-right">{fmtKES(p.stake)}</td>
                    <td className="num px-2 py-3 text-right">{p.mult.toFixed(2)}x</td>
                    <td className={cn("num px-2 py-3 text-right font-bold", lost ? "text-down" : "text-up")}>
                      {lost ? `Loss -${fmtKES(p.stake)}` : won ? `Profit +${fmtKES(p.stake * p.mult - p.stake)}` : fmtKES(p.stake * p.mult)}
                    </td>
                    <td className="num px-2 py-3 text-right">
                      <span className={cn("font-bold", lost ? "text-down" : won ? "text-up" : "text-muted-foreground")}>
                        {profit >= 0 ? "+" : "−"}{fmtKES(Math.abs(profit))}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-xs">
                      {p.status === "open" ? (
                        <span className="num text-muted-foreground">in {fmtResolveEta(positionResolveAt(p) - now)}</span>
                      ) : (
                           <div className="inline-flex items-center gap-2 justify-end">
                          <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold", won ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30" : "bg-orange-500/15 text-orange-400")}>
                            {won ? "You Won! 🎉" : "Lost"}
                          </span>
                          {won && (
                            <button
                              type="button"
                              onClick={() => handleShareWin(p)}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600/80 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-600"
                            >
                              <Share2 className="size-2.5" />
                              <span>Share</span>
                            </button>
                          )}
                        </div>

                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Minimizer Toggle for large lists */}
        {rows.length > 4 && (
          <div className="border-t border-border/60 p-2 text-center">
            <button
              onClick={() => setExpanded(!expanded)}
              className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              <span>{expanded ? "Show less" : `Show all ${rows.length} positions`}</span>
              {expanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            </button>
          </div>
              )}
      </div>
    );
  };

  return (

    <div className="mx-auto max-w-5xl space-y-5 px-3 pt-4 md:px-6 md:pt-6">
      <h1 className="text-2xl font-bold">Portfolio</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {stats.map(([l, v, c]) => (
          <div key={l} className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">{l}</p>
            <p className={cn("num mt-1 break-words text-base font-bold", c)}>{v}</p>
          </div>
        ))}
      </div>
      <section className="rounded-xl border bg-card p-4">
        <p className="mb-2 text-sm font-semibold">P&amp;L performance</p>
        <StepChart
          data={pnlData}
          domain={niceDomain(pnlData.map((p) => p.p))}
          valueFormat={fmtAxisKES}
          color={pnl >= 0 ? "var(--up)" : "var(--down)"}
        />
      </section>
      <section className="rounded-xl border bg-card">
        <p className="border-b px-4 py-3 text-sm font-semibold">Active positions</p>
        {open.length ? (
          <PositionList rows={open} /> 
        ) : (
          <p className="p-5 text-sm text-muted-foreground">No open positions.</p>
        )}
      </section>
      <section className="rounded-xl border bg-card">
        <p className="border-b px-4 py-3 text-sm font-semibold">Settled</p>
        <PositionList rows={settled} />
      </section>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import btcAsset from "@/assets/btc.png.asset.json";
import { assets, fmtPrice, useLivePrice, useRound } from "@/lib/crypto";
import { flashMultipliers } from "@/lib/trading-rules";
import { Odometer } from "./Odometer";

export function FlashWidget() {
  const a = assets[0] ?? { sym: "BTC", name: "Bitcoin", seed: 88500, decimals: 2 };
  const { price, live } = useLivePrice(a);
  const { round, remaining } = useRound();
  const lock = useRef<{ r: number; p: number } | null>(null);
  const [, force] = useState(0);

  // Fetch true Binance price immediately on mount so there is zero initial delay or seed hallucination
  const [initialPrice, setInitialPrice] = useState<number | null>(null);
  useEffect(() => {
    fetch("https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT")
      .then((r) => r.json())
      .then((d) => {
        const val = Number(d.price);
        if (Number.isFinite(val) && val > 0) setInitialPrice(val);
      })
      .catch(() => {});
  }, []);

  const activePrice = price && live ? price : initialPrice ?? price ?? 88500;

  useEffect(() => {
    if (round !== null && activePrice && lock.current?.r !== round) {
      lock.current = { r: round, p: activePrice };
      force((x) => x + 1);
    }
  }, [round, activePrice]);

  const targetPrice = lock.current?.p ?? activePrice;
  const { up: multUp, down: multDown } = flashMultipliers(activePrice, targetPrice);

  return (
    <Link
      to="/flash"
      className="group relative flex min-h-[145px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/50 hover:shadow-md active:scale-[0.99] cursor-pointer"
    >
      {/* 1. Header: Bitcoin Image + Title + 60s Countdown */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-500/10 ring-1 ring-amber-500/25 p-1 shadow-xs">
            <img
              src={btcAsset.url}
              alt="Bitcoin"
              className="size-7 object-contain"
              loading="lazy"
            />
          </div>
          <div className="min-w-0">
            <p className="line-clamp-1 text-sm font-bold text-foreground group-hover:text-primary transition-colors">
              BTC 60s Flash
            </p>
            <p className="truncate text-[11px] text-muted-foreground flex items-center gap-1.5">
              <span className={`inline-block size-1.5 rounded-full ${live ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
              {live ? "Live Binance" : "Connecting..."} · 60s Round
            </p>
          </div>
        </div>

        <span className="num shrink-0 rounded-md bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary flex items-center gap-0.5">
          <Odometer
            value={remaining ?? 0}
            format={(s) => `00:${String(Math.max(0, Math.floor(s))).padStart(2, "0")}`}
          />
        </span>
      </div>

      {/* 2. Price Tracker: Orange Current Price vs Blue Strike Target */}
      <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-border/40 bg-muted/30 p-2.5">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Current Price
          </span>
          <span className="num text-sm font-black text-orange-500 leading-snug">
            $<Odometer value={activePrice} format={(v) => fmtPrice(v, 2)} />
          </span>
        </div>
        <div className="flex flex-col items-end text-right">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Round Strike Target
          </span>
          <span className="num text-sm font-black text-blue-500 leading-snug">
            $<Odometer value={targetPrice} format={(v) => fmtPrice(v, 2)} />
          </span>
        </div>
      </div>

      {/* 3. Action Buttons: Up / Down with Live Odds */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="btn-3d bg-up text-up-foreground [--bevel:var(--up-bevel)] inline-flex h-8 select-none items-center justify-center gap-1.5 rounded-lg text-xs font-bold shadow-xs">
          <span>▲ Up</span>
          <span className="num">{multUp.toFixed(2)}x</span>
        </div>
        <div className="btn-3d bg-down text-down-foreground [--bevel:var(--down-bevel)] inline-flex h-8 select-none items-center justify-center gap-1.5 rounded-lg text-xs font-bold shadow-xs">
          <span>▼ Down</span>
          <span className="num">{multDown.toFixed(2)}x</span>
        </div>
      </div>
    </Link>
  );
}

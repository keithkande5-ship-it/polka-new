import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import btcAsset from "@/assets/btc.png.asset.json";
import { assets, fmtPrice, useLivePrice, useRound } from "@/lib/crypto";
import { flashMultipliers } from "@/lib/trading-rules";
import { Odometer } from "./Odometer";

export function FlashWidget() {
  const a = assets[0] ?? { sym: "BTC", name: "Bitcoin", seed: 108000, decimals: 2 };
  const { price, live } = useLivePrice(a);
  const { round, remaining } = useRound();
  const lock = useRef<{ r: number; p: number } | null>(null);
  const [, force] = useState(0);

  useEffect(() => {
    if (round !== null && price && lock.current?.r !== round) {
      lock.current = { r: round, p: price };
      force((x) => x + 1);
    }
  }, [round, price]);

  const { up: multUp, down: multDown } = flashMultipliers(price, lock.current?.p ?? null);

  return (
    <Link
      to="/flash"
      className="group relative flex min-h-[165px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/50 hover:shadow-md active:scale-[0.99] cursor-pointer"
    >
      {/* 1. Header: Official Bitcoin Image + Title + 60s Odometer Timer */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-500/10 ring-1 ring-amber-500/25 p-1 shadow-sm">
            <img
              src={btcAsset.url}
              alt="Bitcoin"
              className="size-8 object-contain"
              loading="lazy"
            />
          </div>
          <div className="min-w-0">
            <p className="line-clamp-1 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
              BTC 60s Up/Down
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground flex items-center gap-1.5">
              <span className={`inline-block size-1.5 rounded-full ${live ? "bg-emerald-500 animate-pulse" : "bg-muted-foreground"}`} />
              {live ? "Binance Live" : "Backup Feed"} · 60s Cycle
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

      {/* 2. Price Tracker: Orange Current Price vs Blue Target Price */}
      <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl border border-border/40 bg-muted/30 p-2.5">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Current Price
          </span>
          <span className="num text-sm font-bold text-orange-500 leading-snug">
            $<Odometer value={price ?? 0} format={(v) => fmtPrice(v, 2)} />
          </span>
        </div>
        <div className="flex flex-col items-end text-right">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Target Price
          </span>
          <span className="num text-sm font-bold text-blue-500 leading-snug">
            $<Odometer value={lock.current?.p ?? price ?? 0} format={(v) => fmtPrice(v, 2)} />
          </span>
        </div>
      </div>

      {/* 3. Action Buttons: Up / Down with Live Multipliers */}
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <div className="btn-3d bg-up text-up-foreground [--bevel:var(--up-bevel)] inline-flex h-8 select-none items-center justify-center gap-1.5 rounded-lg text-xs font-bold shadow-sm transition-transform group-hover:brightness-105">
          <span>▲ Up</span>
          <span className="num">{multUp.toFixed(2)}x</span>
        </div>
        <div className="btn-3d bg-down text-down-foreground [--bevel:var(--down-bevel)] inline-flex h-8 select-none items-center justify-center gap-1.5 rounded-lg text-xs font-bold shadow-sm transition-transform group-hover:brightness-105">
          <span>▼ Down</span>
          <span className="num">{multDown.toFixed(2)}x</span>
        </div>
      </div>
    </Link>
  );
}

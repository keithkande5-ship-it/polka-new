import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Zap } from "lucide-react";
import { assets, fmtPrice, useLivePrice, useRound } from "@/lib/crypto";
import { flashMultipliers } from "@/lib/trading-rules";
import { Btn3D } from "./ui";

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
  const up = price && lock.current ? price >= lock.current.p : true;
  return (
    <div className="group relative flex min-h-[155px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/50">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Zap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
              BTC 60s Up/Down
            </p>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {live ? "Binance live" : "Backup feed"} · To beat $
              {fmtPrice(lock.current?.p ?? null, 2)}
            </p>
          </div>
        </div>
        <span className="num shrink-0 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-bold text-primary">
          00:{String(remaining).padStart(2, "0")}
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">BTC/USD</span>
        <span className={`num text-sm font-bold ${up ? "text-up" : "text-down"}`}>
          ${fmtPrice(price, 2)}
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Link to="/flash">
          <Btn3D variant="up" className="num h-8 w-full text-xs">
            Up {multUp.toFixed(2)}x
          </Btn3D>
        </Link>
        <Link to="/flash">
          <Btn3D variant="down" className="num h-8 w-full text-xs">
            Down {multDown.toFixed(2)}x
          </Btn3D>
        </Link>
      </div>
    </div>
  );
}

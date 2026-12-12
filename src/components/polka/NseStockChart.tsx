import { useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine } from "recharts";
import { fmtKES } from "@/lib/markets";

interface StockHistoryPoint {
  time: string;
  price: number;
}

interface MilestonePill {
  date: string;
  price: number;
  met: boolean;
}

interface NseStockChartProps {
  symbol: string;
  targetPrice: number;
  currentPrice: number;
  history?: StockHistoryPoint[];
  milestones?: MilestonePill[];
}

export function NseStockChart({
  symbol,
  targetPrice,
  currentPrice,
  history = [
    { time: "09:00", price: currentPrice * 0.98 },
    { time: "11:00", price: currentPrice * 0.99 },
    { time: "13:00", price: currentPrice * 1.01 },
    { time: "15:00", price: currentPrice },
  ],
  milestones = [
    { date: "4 Dec", price: 33.4, met: true },
    { date: "3 Dec", price: 32.8, met: false },
    { date: "2 Dec", price: 33.1, met: true },
  ],
}: NseStockChartProps) {
  const [activeMilestone, setActiveMilestone] = useState<MilestonePill | null>(null);

  const minPrice = Math.min(...history.map((d) => d.price), targetPrice) * 0.95;
  const maxPrice = Math.max(...history.map((d) => d.price), targetPrice) * 1.05;

  return (
    <div className="my-4 space-y-3 rounded-xl border border-border/60 bg-card p-3.5 shadow-xs">
      {/* Top Header Row */}
      <div className="flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
          NSE Kenya · {symbol} Daily Close
        </span>
        <span className="text-xs font-semibold tabular text-muted-foreground">
          Target: <strong className="text-foreground">{targetPrice.toFixed(2)} KES</strong>
        </span>
      </div>

      {/* Main Stock Chart */}
      <div className="h-44 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={history} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="nseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.4} />
                <stop offset="95%" stopColor="var(--primary)" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
            <YAxis domain={[minPrice, maxPrice]} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v.toFixed(1)}`} />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold shadow">
                      {fmtKES(Number(payload[0]?.value))}
                    </div>
                  );
                }
                return null;
              }}
            />
            <ReferenceLine y={targetPrice} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: `Tgt: ${targetPrice}`, fill: "#f59e0b", fontSize: 10, position: "top" }} />
            <Area type="monotone" dataKey="price" stroke="var(--primary)" strokeWidth={2} fillOpacity={1} fill="url(#nseGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Stacked Round Milestone History Pills */}
      <div className="space-y-1.5 pt-1 border-t border-border/40">
        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          Previous Closes:
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {milestones.map((m, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActiveMilestone(activeMilestone === m ? null : m)}
              className={`flex flex-col items-center justify-center rounded-lg border px-3 py-1 transition-all ${
                m.met
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "border-border bg-muted/40 text-muted-foreground"
              }`}
            >
              <span className="text-xs font-bold tabular">{m.price.toFixed(2)} KES</span>
              <span className="text-[10px] font-medium opacity-80">{m.date}</span>
            </button>
          ))}
        </div>
        {activeMilestone && (
          <div className="rounded-md bg-muted/40 p-2 text-xs font-medium text-foreground">
            On <strong>{activeMilestone.date}</strong>, {symbol} closed at <strong>{activeMilestone.price.toFixed(2)} KES</strong> ({activeMilestone.met ? "Above Target ✓" : "Below Target"}).
          </div>
        )}
      </div>
    </div>
  );
}

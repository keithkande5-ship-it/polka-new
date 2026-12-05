import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Trophy,
  Flame,
  Coins,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Users,
  TrendingUp,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const SKIP_CONFIRM_KEY = "polka_derby_skip_confirm";

export const Route = createFileRoute("/derby")({
  head: () => ({
    meta: [
      { title: "Crypto Combo Derby — Live Competitions | Polka" },
      { name: "description", content: "Compete in live crypto derbies. Pick your 3-coin combo and win pooled community prizes." },
      { property: "og:title", content: "Crypto Combo Derby | Polka" },
    ],
  }),
  component: DerbyLobby,
});

interface Competition {
  id: string;
  name: string;
  purse: number;
  entryFee: number;
  playersCount: number;
  maxPlayers: number;
  endsInSeconds: number;
  payouts: [number, number, number]; // 1st, 2nd, 3rd
  badge?: string;
}

const COMPETITIONS: Competition[] = [
  {
    id: "derby-grand",
    name: "Grand Mega Derby",
    purse: 50000,
    entryFee: 250,
    playersCount: 142,
    maxPlayers: 200,
    endsInSeconds: 520,
    payouts: [25000, 15000, 10000],
    badge: "🔥 HOT PURSE",
  },
  {
    id: "derby-speedway",
    name: "Speedway Combo Cup",
    purse: 25000,
    entryFee: 100,
    playersCount: 88,
    maxPlayers: 100,
    endsInSeconds: 245,
    payouts: [12500, 7500, 5000],
    badge: "⚡ FAST 15M",
  },
  {
    id: "derby-flash",
    name: "Tri-Star Sprint",
    purse: 10000,
    entryFee: 50,
    playersCount: 64,
    maxPlayers: 80,
    endsInSeconds: 110,
    payouts: [5000, 3000, 2000],
  },
  {
    id: "derby-rookie",
    name: "Rookie Launchpad",
    purse: 2500,
    entryFee: 20,
    playersCount: 32,
    maxPlayers: 50,
    endsInSeconds: 840,
    payouts: [1250, 750, 500],
  },
];

const AVAILABLE_COINS = [
  { sym: "BTC", name: "Bitcoin", icon: "₿", change: "+3.42%", up: true },
  { sym: "ETH", name: "Ethereum", icon: "Ξ", change: "+5.18%", up: true },
  { sym: "SOL", name: "Solana", icon: "◎", change: "+11.84%", up: true },
  { sym: "BNB", name: "BNB Chain", icon: "✦", change: "+2.05%", up: true },
  { sym: "DOGE", name: "Dogecoin", icon: "Ð", change: "+8.40%", up: true },
  { sym: "XRP", name: "Ripple", icon: "✕", change: "-0.52%", up: false },
];

interface LeaderboardEntry {
  rank: number;
  handle: string;
  squad: string[];
  gain: number;
  projectedPayout: number;
  isUser?: boolean;
}

function DerbyLobby() {
  const { balance, adjustBalance, openCashier, user } = useStore();
  const [selectedComp, setSelectedComp] = useState<Competition>(COMPETITIONS[1]); // Default to Speedway Cup
  const [selectedCoins, setSelectedCoins] = useState<string[]>(["BTC", "ETH", "SOL"]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [doNotRemind, setDoNotRemind] = useState(false);
  const [joined, setJoined] = useState(false);
  const [timeLeft, setTimeLeft] = useState(selectedComp.endsInSeconds);

  // Live countdown timer
  useEffect(() => {
    setTimeLeft(selectedComp.endsInSeconds);
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [selectedComp]);

  // Format seconds into MM:SS
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const toggleCoin = (sym: string) => {
    if (selectedCoins.includes(sym)) {
      if (selectedCoins.length > 1) {
        setSelectedCoins(selectedCoins.filter((c) => c !== sym));
      }
    } else {
      if (selectedCoins.length < 3) {
        setSelectedCoins([...selectedCoins, sym]);
      } else {
        toast.info("Combo capped at 3 coins. Tap a selected token to swap.");
      }
    }
  };

  const handleJoinClick = () => {
    if (balance < selectedComp.entryFee) {
      toast.error(`Insufficient balance. Please deposit at least ${fmtKES(selectedComp.entryFee)} via M-Pesa.`);
      openCashier("deposit", selectedComp.entryFee);
      return;
    }

    const skipConfirm = typeof window !== "undefined" && localStorage.getItem(SKIP_CONFIRM_KEY) === "true";
    if (skipConfirm) {
      executeWalletCut();
    } else {
      setConfirmOpen(true);
    }
  };

  const executeWalletCut = () => {
    if (doNotRemind && typeof window !== "undefined") {
      localStorage.setItem(SKIP_CONFIRM_KEY, "true");
    }
    adjustBalance(-selectedComp.entryFee);
    setJoined(true);
    setConfirmOpen(false);
    toast.success(`Entered ${selectedComp.name}! ${fmtKES(selectedComp.entryFee)} deducted from balance.`);
  };

  // Mock live leaderboard dynamically adjusted with user participation
  const leaderboard: LeaderboardEntry[] = [
    { rank: 1, handle: "@kaboro_trader", squad: ["SOL", "DOGE", "ETH"], gain: 8.42, projectedPayout: selectedComp.payouts[0] },
    {
      rank: 2,
      handle: user?.handle ? `@${user.handle}` : "@you",
      squad: selectedCoins,
      gain: 6.81,
      projectedPayout: selectedComp.payouts[1],
      isUser: joined,
    },
    { rank: 3, handle: "@nairobi_bull", squad: ["BTC", "SOL", "BNB"], gain: 5.74, projectedPayout: selectedComp.payouts[2] },
    { rank: 4, handle: "@eldoret_whale", squad: ["ETH", "DOGE", "BTC"], gain: 4.19, projectedPayout: 0 },
    { rank: 5, handle: "@mombasatrades", squad: ["SOL", "BNB", "XRP"], gain: 2.30, projectedPayout: 0 },
    { rank: 6, handle: "@kisumu_crypto", squad: ["BTC", "ETH", "XRP"], gain: -0.45, projectedPayout: 0 },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-6">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          <span>Back to Markets</span>
        </Link>
        <div className="flex items-center gap-2 rounded-xl bg-secondary/80 px-3 py-1.5 text-xs font-bold">
          <span>Wallet:</span>
          <span className="text-primary font-mono font-black">{fmtKES(balance)}</span>
          <button
            onClick={() => openCashier("deposit")}
            className="rounded-md bg-primary/20 px-2 py-0.5 text-[10px] font-extrabold text-primary hover:bg-primary/30"
          >
            + Add Cash
          </button>
        </div>
      </div>

      {/* Aviator-Style Live Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-card via-card to-primary/10 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-3 py-0.5 text-xs font-black text-primary">
              <Flame className="size-3.5 animate-pulse text-primary" />
              <span>LIVE DERBY ARENA</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-foreground">
              {selectedComp.name}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Pick your 3-coin combo. The top 3 squads with the highest gain over the round win the pool.
            </p>
          </div>

          <div className="flex gap-3">
            <div className="rounded-2xl border border-border bg-card/80 p-3.5 text-center min-w-[120px] shadow-xs">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Total Purse</span>
              <div className="text-xl font-black text-primary font-mono">{fmtKES(selectedComp.purse)}</div>
              <span className="text-[10px] text-emerald-500 font-bold">Top 3 Split</span>
            </div>
            <div className="rounded-2xl border border-border bg-card/80 p-3.5 text-center min-w-[100px] shadow-xs">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Round Ends</span>
              <div className="text-xl font-black text-no font-mono">{formatTime(timeLeft)}</div>
              <span className="text-[10px] text-muted-foreground">{selectedComp.playersCount} Entrants</span>
            </div>
          </div>
        </div>

        {/* User Status Bar if Entered */}
        {joined && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-emerald-500" />
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                You are currently Ranked #2 (In The Money! 🟢 Projected: {fmtKES(selectedComp.payouts[1])})
              </span>
            </div>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">+6.81% Gain</span>
          </div>
        )}
      </div>

      {/* Main Grid: Squad Picker & Real-Time Leaderboard */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Build Your 3-Coin Squad */}
        <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-foreground">Select Your 3-Coin Squad</h2>
              <p className="text-xs text-muted-foreground">Pick 3 tokens ({selectedCoins.length}/3 chosen)</p>
            </div>
            <span className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-black text-primary">
              Entry: {fmtKES(selectedComp.entryFee)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {AVAILABLE_COINS.map((c) => {
              const isSelected = selectedCoins.includes(c.sym);
              return (
                <button
                  key={c.sym}
                  type="button"
                  onClick={() => toggleCoin(c.sym)}
                  className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all ${
                    isSelected
                      ? "border-primary bg-primary/10 ring-1 ring-primary shadow-xs"
                      : "border-border bg-secondary/40 hover:bg-secondary/70"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-background text-xs font-black shadow-xs">
                      {c.icon}
                    </span>
                    <div>
                      <div className="font-black text-xs text-foreground">{c.sym}</div>
                      <div className="text-[10px] text-muted-foreground">{c.name}</div>
                    </div>
                  </div>
                  <span className={`text-xs font-mono font-bold ${c.up ? "text-emerald-500" : "text-no"}`}>
                    {c.change}
                  </span>
                </button>
              );
            })}
          </div>

          {joined ? (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-secondary/80 p-3 text-xs font-bold text-muted-foreground">
              <CheckCircle2 className="size-4 text-emerald-500" />
              <span>Squad Locked: {selectedCoins.join(" + ")}</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={selectedCoins.length !== 3}
              onClick={handleJoinClick}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-sm font-black text-primary-foreground shadow-md hover:opacity-95 transition-all disabled:opacity-50"
            >
              <Coins className="size-4" />
              <span>Enter Competition ({fmtKES(selectedComp.entryFee)})</span>
            </button>
          )}
        </div>

        {/* Right Column: Live Real-Time Leaderboard */}
        <div className="space-y-4 rounded-3xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="size-4 text-amber-500" />
              <h2 className="text-base font-black text-foreground">Live Standings</h2>
            </div>
            <span className="text-[11px] font-bold text-muted-foreground">Payouts Top 3</span>
          </div>

          <div className="divide-y divide-border rounded-xl border border-border/60 overflow-hidden">
            {leaderboard.map((item) => (
              <div
                key={item.rank}
                className={`flex items-center justify-between p-2.5 text-xs transition-colors ${
                  item.isUser
                    ? "bg-primary/10 font-bold border-l-4 border-l-primary"
                    : item.rank <= 3
                    ? "bg-secondary/30"
                    : "bg-card"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className={`flex size-6 items-center justify-center rounded-full text-xs font-black ${
                    item.rank === 1 ? "bg-amber-500/20 text-amber-600" :
                    item.rank === 2 ? "bg-slate-300/30 text-foreground" :
                    item.rank === 3 ? "bg-amber-700/20 text-amber-700" : "text-muted-foreground"
                  }`}>
                    {item.rank}
                  </span>
                  <div>
                    <div className="font-bold text-foreground flex items-center gap-1.5">
                      <span>{item.handle}</span>
                      {item.isUser && <span className="rounded bg-primary px-1 py-0.2 text-[9px] text-white">YOU</span>}
                    </div>
                    <div className="flex gap-1 text-[10px] text-muted-foreground">
                      {item.squad.map((s) => (
                        <span key={s} className="rounded bg-background px-1 py-0.2 font-mono border border-border/40">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className={`font-mono font-bold ${item.gain >= 0 ? "text-emerald-500" : "text-no"}`}>
                    {item.gain >= 0 ? `+${item.gain}%` : `${item.gain}%`}
                  </div>
                  {item.projectedPayout > 0 ? (
                    <div className="text-[10px] font-bold text-primary">
                      {fmtKES(item.projectedPayout)}
                    </div>
                  ) : (
                    <div className="text-[10px] text-muted-foreground">—</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Section: Browse All Ongoing Competitions (Ordered by Prize Pool) */}
      <div className="space-y-3 pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-foreground">All Ongoing Competitions</h2>
          <span className="text-xs text-muted-foreground">Arranged by Prize Pool</span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {COMPETITIONS.map((c) => {
            const isSelected = selectedComp.id === c.id;
            return (
              <div
                key={c.id}
                onClick={() => {
                  setSelectedComp(c);
                  setJoined(false);
                }}
                className={`flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border p-4 transition-all cursor-pointer ${
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary shadow-xs"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Trophy className="size-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-sm text-foreground">{c.name}</h3>
                      {c.badge && (
                        <span className="rounded-full bg-primary/20 px-2 py-0.5 text-[9px] font-black text-primary">
                          {c.badge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                      <span>Entry: <strong className="text-foreground">{fmtKES(c.entryFee)}</strong></span>
                      <span>•</span>
                      <span>{c.playersCount}/{c.maxPlayers} Entrants</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between w-full sm:w-auto gap-4">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground">Purse</span>
                    <div className="text-base font-black text-primary font-mono">{fmtKES(c.purse)}</div>
                  </div>
                  <button
                    type="button"
                    className={`rounded-xl px-4 py-2 text-xs font-black transition-all ${
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary hover:bg-secondary/80 text-foreground"
                    }`}
                  >
                    {isSelected ? "Active Room" : "Switch Room"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Entry Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogTitle className="text-base font-bold">Confirm Derby Entry</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Entry fee will be deducted directly from your Polka wallet balance.
          </DialogDescription>

          <div className="my-3 space-y-2 rounded-xl border border-border bg-secondary/50 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Competition:</span>
              <strong className="text-foreground">{selectedComp.name}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Entry Fee:</span>
              <strong className="text-foreground">{fmtKES(selectedComp.entryFee)}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Your Balance After:</span>
              <strong className="text-primary">{fmtKES(Math.max(0, balance - selectedComp.entryFee))}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Squad Combo:</span>
              <strong className="text-foreground">{selectedCoins.join(" + ")}</strong>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={doNotRemind}
              onChange={(e) => setDoNotRemind(e.target.checked)}
              className="size-3.5 rounded border-input"
            />
            <span>Do not remind me again (1-click entry)</span>
          </label>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="flex-1 rounded-xl border border-border py-2.5 text-xs font-bold text-muted-foreground hover:bg-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={executeWalletCut}
              className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95"
            >
              Confirm ({fmtKES(selectedComp.entryFee)})
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, Home, Search, Zap, LineChart, Trophy, Smartphone, Plus, Gift, Menu } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useStore } from "@/lib/store";
import { fmtKES, getMarket, useMarketsVersion } from "@/lib/markets";
import { cn } from "@/lib/utils";
import { Avatar } from "./AccountUI";
import { Odometer } from "./Odometer";
import { Btn3D, Logo } from "./ui";
function OddsToggle() {
  const { oddsMode, setOddsMode } = useStore();
  return (
    <div className="flex rounded-lg bg-secondary p-0.5 text-xs font-semibold">
      {(["prob", "odds"] as const).map((m) => (
        <button
          key={m}
          onClick={() => setOddsMode(m)}
          className={cn(
            "num rounded-md px-2 py-1 transition-colors",
            oddsMode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {m === "prob" ? "% Prob" : "x Mult"}
        </button>
      ))}
    </div>
  );
}

function MobileOddsToggle() {
  const { oddsMode, setOddsMode } = useStore();
  return <Btn3D aria-label={oddsMode === "prob" ? "Show multipliers" : "Show probabilities"} title="Odds display" onClick={() => setOddsMode(oddsMode === "prob" ? "odds" : "prob")} className="num h-8 w-8 px-0 text-xs sm:hidden">{oddsMode === "prob" ? "%" : "×"}</Btn3D>;
}

function Bellbox() {
  const { notifs, markAllRead } = useStore();
  const unread = notifs.filter((n) => !n.read).length;
  return (
    <Popover onOpenChange={(o) => !o && markAllRead()}>
      <PopoverTrigger asChild>
        <button
          aria-label="Notifications"
          className="relative grid h-9 w-9 place-items-center rounded-lg hover:bg-secondary"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="num absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="border-b px-4 py-3 text-sm font-semibold">Notifications</div>
        <div className="max-h-96 overflow-y-auto">
          {notifs.map((n) => (
            <a
              key={n.id}
              href={n.href ?? "/portfolio"}
              className={cn("flex gap-3 border-b px-4 py-3 hover:bg-secondary/60", !n.read && "bg-primary/5")}
            >
              <div
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                  n.kind === "win"
                    ? "bg-up/15 text-up"
                    : n.kind === "mpesa"
                      ? "bg-mpesa/15 text-mpesa"
                      : "bg-secondary",
                )}
              >
                {n.kind === "win" ? (
                  <Trophy className="h-4 w-4" />
                ) : (
                  <Smartphone className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="num truncate text-xs text-muted-foreground">{n.body}</p>
              </div>
              <span className="text-[11px] text-muted-foreground">{n.ago}</span>
            </a>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

const nav = [
  { to: "/", label: "Markets", icon: Home },
  { to: "/search", label: "Search", icon: Search },
  { to: "/rewards", label: "Rewards", icon: Gift },
  { to: "/portfolio", label: "Portfolio", icon: LineChart },
] as const;

export function Header() {
  const { balance, openCashier, setProfileOpen, user, openAuth, positions } = useStore();
  useMarketsVersion();
  const openPositions = positions.filter((p) => p.status === "open");
  const openValue = openPositions.reduce(
    (a, p) =>
      a +
      p.stake *
        p.mult *
        (getMarket(p.marketId)?.outcomes.find((o) => o.label === p.outcome)?.prob ?? 1 / p.mult),
    0,
  );
  const openPnl = openValue - openPositions.reduce((a, p) => a + p.stake, 0);
  return (
       <header className="sticky top-0 z-40 h-14 border-b border-border/60 bg-gradient-to-b from-background via-background/95 to-background/90 backdrop-blur-xl shadow-sm shadow-black/5 dark:shadow-black/20">
      <div className="mx-auto grid h-14 max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 md:flex md:gap-3 md:px-6">
        <Link to="/" className="min-w-0 shrink-0" aria-label="Polka home">
          <Logo size={26} className="max-w-[85px] md:max-w-[105px]" />
        </Link>
               <nav className="ml-6 hidden items-center gap-1.5 md:flex">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/" }}
              className={cn(
                "flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                n.to === "/rewards"
                  ? "text-rewards hover:bg-rewards/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
              activeProps={{
                className: n.to === "/rewards" ? "bg-rewards/15 text-rewards font-bold" : "bg-primary/10 text-primary font-bold",
              }}
            >
              {n.to === "/rewards" ? (
                <Gift className="h-3.5 w-3.5 animate-[bounce_2.5s_infinite] text-rewards" />
              ) : (
                <n.icon className="h-3.5 w-3.5 opacity-70" />
              )}
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:gap-2">
          <MobileOddsToggle />
          <div className="hidden sm:block">
            <OddsToggle />
          </div>
          {user ? (
            <>
              <Link to="/portfolio" className="hidden text-right text-xs lg:block">
                <span className="text-muted-foreground">Open Positions</span>
                <Odometer
                  value={openValue}
                  format={(v) => fmtKES(v, 2)}
                  className={cn(
                    "block",
                    openPnl > 0.01 ? "text-up" : openPnl < -0.01 ? "text-down" : "text-foreground",
                  )}
                />
              </Link>
                         <Link
                to="/wallet"
                className={cn(
                  "flex items-baseline gap-1 px-1 py-0.5 text-xs sm:text-sm md:text-base font-black font-mono hover:underline transition-all",
                  balance < 10 ? "text-rose-500 dark:text-rose-400" : "text-emerald-500"
                )}
                title="View Wallet & Cashier"
              >
                <span className={cn("text-[11px] font-bold", balance < 10 ? "text-rose-600/80 dark:text-rose-400/80" : "text-emerald-600/80 dark:text-emerald-400/80")}>Bal</span>
                <Odometer value={balance} format={(v) => fmtKES(v, 2)} />
              </Link>
              <button
                onClick={() => openCashier("deposit")}
                className={cn(
                  "flex h-8 sm:h-9 items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-black px-3.5 text-xs sm:text-sm shadow-[0_3px_0_0_#059669] active:shadow-[0_1px_0_0_#059669] transition-all cursor-pointer",
                  balance < 10 && "animate-[bounce_2s_infinite] ring-2 ring-emerald-400/50"
                )}
                title="Quick M-Pesa Deposit"
              >
                Deposit
              </button>

              <Bellbox />

            </>
          ) : (
            <>
              <Btn3D className="h-9 px-3 text-xs" onClick={() => openAuth("login")}>
                Log in
              </Btn3D>
              <Btn3D
                variant="primary"
                className="h-9 px-3 text-xs"
                onClick={() => openAuth("signup")}
              >
                Sign up
              </Btn3D>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { positions, setProfileOpen } = useStore();
  const openStake = positions
    .filter((p) => p.status === "open")
    .reduce((a, p) => a + p.stake, 0);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">

      {nav.map((n) => {
        const active =
          n.to === "/" ? path === "/" || path.startsWith("/market") : path.startsWith(n.to);
        return (
          <Link
            key={n.to}
            to={n.to}
            className={cn(
              "flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
                      {n.to === "/rewards" ? (
              <span className="relative flex h-5 w-5 items-center justify-center">
                <Gift className="h-5 w-5 text-rewards animate-[bounce_2s_infinite]" />
                <span className="absolute -top-1 -right-1 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rewards opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-rewards" />
                </span>
              </span>
            ) : n.to === "/portfolio" && openStake > 0 ? (
              <span className="num grid h-5 place-items-center rounded-full bg-primary/15 px-2 text-[10px] font-bold text-primary">
                {fmtKES(openStake)}
              </span>
            ) : (
              <n.icon className="h-5 w-5" />
            )}
            {n.label}
          </Link>
               );
      })}
      <button
        onClick={() => setProfileOpen(true)}
        className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground hover:text-foreground"
      >
        <Menu className="h-5 w-5" />
        Menu
      </button>
    </nav>

  );
}

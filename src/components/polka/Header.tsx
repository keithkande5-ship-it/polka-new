import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, Home, Search, Zap, LineChart, Trophy, Smartphone, Plus, Gift, Menu } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useStore } from "@/lib/store";
import { fmtKES, getMarket, useMarketsVersion } from "@/lib/markets";
import { cn } from "@/lib/utils";
import { Avatar } from "./AccountUI";
import { Odometer } from "./Odometer";
import { Btn3D, Logo } from "./ui";
import { useMobileNavHide } from "@/hooks/use-mobile-nav-hide";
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
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3 md:px-6">
        {/* Top Left: Polka Logo */}
        <Link to="/" className="min-w-0 shrink-0" aria-label="Polka home">
          <Logo size={26} className="max-w-[85px] md:max-w-[105px]" />
        </Link>

        {/* Top Right: Mobile = Balance + Topup + Bell | Desktop = Open Positions + Bell + Menu */}
        <div className="ml-auto flex shrink-0 items-center gap-2 md:gap-3">
          {user ? (
            <>
              {/* Mobile balance + green Topup */}
              <div className="flex items-center gap-2 md:hidden">
                <Link
                  to="/wallet"
                  className={cn(
                    "num flex items-center gap-1 whitespace-nowrap text-xs font-bold tabular-nums",
                    balance < 10 ? "text-down" : "text-up",
                  )}
                >
                  <span className="text-[10px] font-medium text-muted-foreground">Bal</span>
                  <Odometer value={balance} format={(v) => fmtKES(v, 2)} />
                </Link>
                <button
                  type="button"
                  onClick={() => openCashier("deposit")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1 rounded-lg bg-up px-2.5 text-xs font-bold text-white transition-transform active:scale-95",
                    balance < 10 && "animate-bounce",
                  )}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Topup
                </button>
              </div>

              {/* Desktop open positions */}
              <Link to="/portfolio" className="hidden text-right text-xs md:block">
                <span className="block text-[10px] leading-tight text-muted-foreground">Open Positions</span>
                <Odometer
                  value={openValue}
                  format={(v) => fmtKES(v, 2)}
                  className={cn(
                    "num block text-xs font-bold sm:text-sm",
                    openPnl > 0.01 ? "text-up" : openPnl < -0.01 ? "text-down" : "text-foreground",
                  )}
                />
              </Link>

              {/* Notifications bell (last on mobile) */}
              <Bellbox />

              {/* Desktop menu button */}
              <button
                onClick={() => setProfileOpen(true)}
                aria-label="Open menu"
                className="hidden h-9 w-9 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground md:grid"
                title="Menu"
              >
                <Menu className="h-5 w-5" />
              </button>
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
  const isMarketsPage = path === "/";
  const hidden = useMobileNavHide(isMarketsPage);
  const openStake = positions
    .filter((p) => p.status === "open")
    .reduce((a, p) => a + p.stake, 0);

  return (
    <nav
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 rounded-t-3xl border-x border-t border-border/80 bg-background/90 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.10)] backdrop-blur-xl transition-transform duration-300 ease-out will-change-transform dark:bg-background/85 dark:shadow-[0_-10px_34px_rgba(0,0,0,0.45)] md:hidden",
        hidden ? "translate-y-[110%] pointer-events-none" : "translate-y-0",
      )}
    >
      {nav.map((n) => {
        const active =
          n.to === "/" ? path === "/" || path.startsWith("/market") : path.startsWith(n.to);
        return (
          <Link
            key={n.to}
            to={n.to}
            className={cn(
              "flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-[11px] font-medium transition-colors",
              active ? "text-primary" : "text-muted-foreground",
            )}
          >
            {n.to === "/portfolio" && openStake > 0 ? (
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
        className="flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"
      >
        <Menu className="h-5 w-5" />
        Menu
      </button>
    </nav>
  );
}

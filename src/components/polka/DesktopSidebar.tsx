import { useState, useEffect } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Search,
  Gift,
  LineChart,
  Wallet,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  ShieldCheck,
  LogOut,
  User,
  Percent,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtKES } from "@/lib/markets";
import { cn } from "@/lib/utils";
import { Logo } from "./ui";
import { Odometer } from "./Odometer";

const navItems = [
  { to: "/", label: "Markets", icon: Home },
  { to: "/search", label: "Search", icon: Search },
  { to: "/rewards", label: "Rewards", icon: Gift },
  { to: "/portfolio", label: "Portfolio", icon: LineChart },
  { to: "/wallet", label: "Wallet", icon: Wallet },
] as const;

export function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("polka_sidebar_collapsed") === "true";
  });

  const { balance, user, openAuth, openCashier, oddsMode, setOddsMode, isStaff } = useStore();
  const currentPath = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    localStorage.setItem("polka_sidebar_collapsed", String(collapsed));
  }, [collapsed]);

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-40 hidden md:flex flex-col border-r border-border/60 bg-background/95 backdrop-blur-xl transition-all duration-300 ease-in-out select-none",
        collapsed ? "w-16" : "w-56"
      )}
    >
      {/* Sidebar Header */}
      <div className="flex h-14 items-center justify-between px-3 border-b border-border/50">
        <Link to="/" className="flex items-center gap-2 overflow-hidden" aria-label="Polka Home">
          <div className="shrink-0 flex items-center justify-center">
            <Logo size={24} className="max-w-[78px]" />
          </div>
        </Link>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {/* Main Nav Links */}
      <nav className="flex-1 space-y-1 p-2 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = item.to === "/" ? currentPath === "/" : currentPath.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all",
                isActive
                  ? "bg-primary/10 text-primary font-bold shadow-xs"
                  : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground"
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform group-hover:scale-110",
                  item.to === "/rewards" && "text-rewards"
                )}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}

        {isStaff && (
          <Link
            to="/dude"
            className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold text-amber-500 hover:bg-amber-500/10 transition-all"
            title={collapsed ? "Admin Desk" : undefined}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Admin Desk</span>}
          </Link>
        )}
      </nav>

      {/* Footer Controls / User Account */}
      <div className="border-t border-border/50 p-2 space-y-2">
        {/* Odds Mode Toggle */}
        <button
          onClick={() => setOddsMode(oddsMode === "prob" ? "odds" : "prob")}
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-secondary transition-colors",
            collapsed && "justify-center px-0"
          )}
          title="Toggle Odds / Probability display"
        >
          <Percent className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && (
            <span className="truncate">
              Display: <span className="text-foreground">{oddsMode === "prob" ? "% Prob" : "× Odds"}</span>
            </span>
          )}
        </button>

        {/* User Balance & Deposit Button */}
        {user ? (
          <div className={cn("space-y-1.5", collapsed && "flex flex-col items-center")}>
            <Link
              to="/wallet"
              className={cn(
                "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-mono font-bold hover:bg-secondary/80 transition-all",
                balance < 10 ? "text-rose-500" : "text-emerald-500",
                collapsed && "justify-center px-0"
              )}
              title="View wallet"
            >
              <span className="text-[10px] opacity-70">Bal</span>
              {!collapsed ? (
                <Odometer value={balance} format={(v) => fmtKES(v, 2)} className="truncate" />
              ) : (
                <span className="text-[11px]">{Math.round(balance)}</span>
              )}
            </Link>
            <button
              onClick={() => openCashier("deposit")}
              className={cn(
                "flex w-full items-center justify-center rounded-lg bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-black py-1.5 text-xs shadow-[0_2px_0_0_#059669] transition-all",
                collapsed && "h-8 w-8 p-0"
              )}
              title="Quick M-Pesa Deposit"
            >
              {collapsed ? "+" : "Deposit"}
            </button>
          </div>
        ) : (
          <button
            onClick={() => openAuth("login")}
            className={cn(
              "flex w-full items-center justify-center rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-1.5 text-xs transition-all",
              collapsed && "h-8 w-8 p-0"
            )}
            title="Log in"
          >
            {collapsed ? <User className="h-4 w-4" /> : "Log in"}
          </button>
        )}
      </div>
    </aside>
  );
}

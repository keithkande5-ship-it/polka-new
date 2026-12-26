import { useEffect, useRef, useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Flame, TrendingUp, Clock, HelpCircle, ShieldAlert, ChevronLeft, ChevronRight } from "lucide-react";
import { markets, useCategories, useMarketsVersion, type Market } from "@/lib/markets";
import { MarketCard } from "@/components/polka/MarketCard";
import { cn } from "@/lib/utils";
import { PromoBanner } from "@/components/polka/PromoBanner";
import { ComboDerbyCard } from "@/components/polka/ComboDerbyCard";
import { Tutorial } from "@/components/polka/Tutorial";
import { BackToTop } from "@/components/polka/BackToTop";
import btcAsset from "@/assets/btc.png.asset.json";

function CategoryPillIcon({ category }: { category: string }) {
  const key = category.toLowerCase();
  if (key.includes("youtube")) {
    return (
      <svg className="size-3.5 shrink-0 fill-red-600" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    );
  }
  if (key.includes("tiktok")) {
    return (
      <svg className="size-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.5 6.3 6.3 0 0 0 1.86-4.49V8.9a8.18 8.18 0 0 0 4.91 1.63V7.08a4.85 4.85 0 0 1-1-.39z" />
      </svg>
    );
  }
  if (key.includes("instagram")) {
    return (
      <svg className="size-3.5 shrink-0 fill-pink-500" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
      </svg>
    );
  }
  if (key.includes("social") || key === "x" || key.includes("twitter")) {
    return (
      <svg className="size-3 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    );
  }
  if (key.includes("crypto") || key.includes("btc") || key.includes("bitcoin")) {
    return (
      <img
        src={btcAsset.url}
        alt=""
        className="size-3.5 shrink-0 rounded-full object-cover"
      />
    );
  }
  return null;
}

const TRENDING_TAGS = ["#KPLDerby", "#RutoApproval", "#USDKES", "#EPL", "#BTC"];

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) =>
    typeof search["category"] === "string" ? { category: search["category"] } : {},
   head: () => ({
    meta: [
      { title: "Polka — Kenya's Largest Prediction Market | Bet on Kenya Gossip, Trending news, Politics, Football & Current Events like polymarket but for kenya" },
      {
        name: "description",
        content:
          "Kenya's largest prediction market. Trade in Nairobi Gossip, elections, politics, football, economy, crypto and current events with M-Pesa deposits and zero-markup withdrawals (min KES 20).",
      },
      { property: "og:title", content: "Polka — Kenya's Largest Prediction Market" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://polka.co.ke/" },
    ],
    links: [{ rel: "canonical", href: "https://polka.co.ke/" }],
  }),

  component: Home,
});

type StatusTab = "active" | "closed" | "disputed" | "resolved";
type SortOption = "trending" | "new" | "closing";

function Home() {
  const cats = useCategories();
  const categoryRibbonRef = useRef<HTMLDivElement>(null);
  const { category } = Route.useSearch();
   const [cat, setCat] = useState<string>(category ?? "All");
  const [status, setStatus] = useState<StatusTab>("active");
  const [sort, setSort] = useState<SortOption>("closing");
  const [showTutorial, setShowTutorial] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const marketVersion = useMarketsVersion();
  const [initialLoading, setInitialLoading] = useState(markets.length === 0);

  useEffect(() => {
    if (markets.length > 0) {
      const t = setTimeout(() => setInitialLoading(false), 150);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [marketVersion]);

  useEffect(() => {
    setCat(category ?? "All");
  }, [category]);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const allCategories = useMemo(() => {
    const now = Date.now();
    const soonestClose = new Map<string, number>();

    for (const m of markets) {
      if (!m.category) continue;
      const isSettled = m.state === "settled" || m.state === "resolved";
      const isClosed = m.state === "closed" || (m.closesAt !== undefined && m.closesAt <= now);
      if (isSettled || isClosed || m.state === "disputed") continue;
      const t = m.closesAt && m.closesAt > now ? m.closesAt : Number.MAX_SAFE_INTEGER - 1;
      const prev = soonestClose.get(m.category);
      if (prev === undefined || t < prev) soonestClose.set(m.category, t);
    }

    const sorted = [...cats]
      .filter((c) => c !== "All")
      .sort((a, b) => {
        const aTime = soonestClose.get(a) ?? Number.MAX_SAFE_INTEGER;
        const bTime = soonestClose.get(b) ?? Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return a.localeCompare(b);
      });

    return ["All", "🔴 Live", ...sorted];
  }, [cats, marketVersion]);

  useEffect(() => {
    const el = categoryRibbonRef.current;
    if (!el) return;

    const updateScroll = () => {
      setCanScrollLeft(el.scrollLeft > 4);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };

    updateScroll();
    el.addEventListener("scroll", updateScroll, { passive: true });
    const ro = new ResizeObserver(updateScroll);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", updateScroll);
      ro.disconnect();
    };
  }, [allCategories.length]);
  const filteredMarkets = useMemo(() => {
    return markets.filter((m) => {
      // 1. Category Filter
      if (cat === "🔴 Live") {
        if (!m.social && !m.crypto && !m.weather && !m.music) return false;
      } else if (cat !== "All" && m.category !== cat) {
        return false;
      }


      // 2. Status Filter
      const isSettled = m.state === "settled" || m.state === "resolved";
      const isDisputed = m.state === "disputed";
      const isClosed =
        !isSettled &&
        !isDisputed &&
        (m.state === "closed" || (m.closesAt !== undefined && m.closesAt <= Date.now()));

           if (status === "active") {
        if (isClosed || isDisputed || isSettled) return false;
      } else if (status === "closed") {
        if (!isClosed) return false;
      } else if (status === "disputed") {
        if (!isDisputed) return false;
      } else if (status === "resolved") {
        if (!isSettled) return false;
      }

      // Never show closed or settled markets when searching or browsing categories unless explicitly selected
      if (status !== "closed" && status !== "resolved") {
        if (isClosed || isSettled) return false;
      }

      // 3. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().replace(/^#/, "");
        const match =
          m.question.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          m.outcomes.some((o) => o.label.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
        }).sort((a, b) => {
      const now = Date.now();
      if (sort === "closing") {
        const aDelta = a.closesAt && a.closesAt > now ? a.closesAt - now : Infinity;
        const bDelta = b.closesAt && b.closesAt > now ? b.closesAt - now : Infinity;
        if (aDelta !== bDelta) return aDelta - bDelta;
        return b.volume - a.volume;
      }
      if (sort === "trending") return b.volume - a.volume;
      return b.id.localeCompare(a.id); // Newest
    });

  }, [cat, status, sort, searchQuery, marketVersion]);


  return (
    <div className="min-h-screen bg-background pb-12">
      {/* 1. Category Ribbon with breathing room, icons, left/right arrows & translucent vignettes */}
      <div className="sticky top-14 z-20 mt-2 bg-background/60 backdrop-blur-md">
        <div className="relative mx-auto max-w-7xl px-2 py-2.5 sm:px-4">
          {/* Left Vignette Fade (shows content underneath) */}
          {canScrollLeft && (
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-background/90 via-background/55 to-transparent dark:from-background/85 dark:via-background/45" />
          )}

          {/* Left Back Button (appears after scrolling right) */}
          {canScrollLeft && (
            <button
              type="button"
              aria-label="Scroll categories left"
              title="Previous categories"
              onClick={() => categoryRibbonRef.current?.scrollBy({ left: -240, behavior: "smooth" })}
              className="absolute left-1.5 top-1/2 z-20 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-border/80 bg-background/90 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-muted sm:left-3"
            >
              <ChevronLeft className="size-4" />
            </button>
          )}

          {/* Horizontal Scrolling Ribbon */}
          <div
            ref={categoryRibbonRef}
            className="no-scrollbar flex items-center gap-2 overflow-x-auto scroll-smooth px-3 py-0.5"
          >
            {allCategories.map((c) => {
              const active = cat === c;
              const isLive = c === "🔴 Live";
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-bold tracking-tight transition-all",
                    active
                      ? "scale-[1.02] bg-foreground text-background shadow-sm"
                      : "bg-muted/70 text-foreground/85 hover:bg-muted hover:text-foreground dark:bg-muted/50",
                    isLive && !active && "text-red-600 dark:text-red-400"
                  )}
                >
                  <CategoryPillIcon category={c} />
                  <span>{c}</span>
                </button>
              );
            })}
          </div>

          {/* Right Forward Button */}
          {canScrollRight && (
            <button
              type="button"
              aria-label="Scroll categories right"
              title="More categories"
              onClick={() => categoryRibbonRef.current?.scrollBy({ left: 240, behavior: "smooth" })}
              className="absolute right-1.5 top-1/2 z-20 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-border/80 bg-background/90 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-muted sm:right-3"
            >
              <ChevronRight className="size-4" />
            </button>
          )}

          {/* Right Vignette Fade (shows content underneath) */}
          {canScrollRight && (
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-background/90 via-background/55 to-transparent dark:from-background/85 dark:via-background/45" />
          )}
        </div>
      </div>


      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-3 space-y-4">
        {/* Derby Slideshow Banner */}
        <PromoBanner />

               {/* Clean separation for Market Feed */}
        <div className="h-1" />


              {/* 4. Responsive Market Cards Grid */}
                         {initialLoading && markets.length === 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4 lg:gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="relative flex flex-col justify-between rounded-2xl border border-border bg-card p-4 min-h-[160px] overflow-hidden"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-20 rounded-md bg-muted animate-pulse" />
                    <div className="h-4 w-12 rounded-full bg-muted/70 animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-4 w-full rounded bg-muted animate-pulse" />
                    <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="h-10 rounded-xl bg-muted/80 animate-pulse" />
                  <div className="h-10 rounded-xl bg-muted/80 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
          ) : filteredMarkets.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-12 text-center space-y-2">
            <ShieldAlert className="h-8 w-8 text-muted-foreground mx-auto" />
            <p className="text-sm font-semibold text-foreground">No {status} markets found</p>
            <p className="text-xs text-muted-foreground">
              Try switching category or clearing your search filters.
            </p>
          </div>
               ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4 lg:gap-4">
            {status === "active" && !searchQuery && (
              <ComboDerbyCard />
            )}
          
          
            {filteredMarkets.map((m) => (
              <MarketCard key={m.id} m={m} />
            ))}
          </div>
        )}


              {/* 5. Educational / How It Works Link Banner */}
        <div className="mt-8 rounded-2xl border border-border bg-card/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-primary shrink-0" />
            <span>New to prediction markets? Learn how trading, resolution, and instant M-Pesa payouts work.</span>
          </div>
                   <div className="flex shrink-0 items-center gap-4">
            <button
              onClick={() => setShowTutorial(true)}
              className="font-semibold text-primary hover:underline cursor-pointer"
            >
              Quick tour
            </button>
            <Link to="/how-it-works" className="font-semibold text-primary hover:underline">
              How Polka Works →
            </Link>
          </div>

        </div>
      </div>
      {showTutorial && <Tutorial variant="home" forceOpen />}
      <BackToTop />
    </div>
  );
}

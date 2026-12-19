import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Search, X, SlidersHorizontal } from "lucide-react";
import { markets, useCategories, useMarketsVersion, type Market } from "@/lib/markets";
import { MarketCard } from "@/components/polka/MarketCard";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [
      { title: "Search & Discover Markets | Polka Kenya" },
      {
        name: "description",
        content: "Search and filter prediction markets on Kenyan politics, football, economy, music charts and crypto.",
      },
      { property: "og:title", content: "Search Markets | Polka" },
      { property: "og:description", content: "Find and filter markets to trade on Polka." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SearchPage,
});

type StatusTab = "all" | "active" | "closed" | "resolved" | "disputed";
type SortOption = "trending" | "new" | "closing";

function SearchPage() {
  const cats = useCategories();
  useMarketsVersion();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [status, setStatus] = useState<StatusTab>("active");
  const [sort, setSort] = useState<SortOption>("trending");

  const allCategories = useMemo(() => ["All", ...cats.filter((c) => c !== "All")], [cats]);

  const filtered = useMemo(() => {
    return markets.filter((m) => {
      // Category Filter
      if (cat !== "All" && m.category !== cat) return false;

      // Status Filter
      const isSettled = m.state === "settled" || m.state === "resolved";
      const isDisputed = m.state === "disputed";
      const isClosed = !isSettled && !isDisputed && (m.state === "closed" || (m.closesAt !== undefined && m.closesAt <= Date.now()));

      if (status === "active") {
        if (isClosed || isDisputed || isSettled) return false;
      } else if (status === "closed") {
        if (!isClosed) return false;
      } else if (status === "disputed") {
        if (!isDisputed) return false;
      } else if (status === "resolved") {
        if (!isSettled) return false;
      }

      // Query Search
      if (q.trim()) {
        const query = q.toLowerCase().replace(/^#/, "");
        const match =
          m.question.toLowerCase().includes(query) ||
          m.category.toLowerCase().includes(query) ||
          m.outcomes.some((o) => o.label.toLowerCase().includes(query));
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
      return b.id.localeCompare(a.id);
    });
  }, [q, cat, status, sort]);

  return (
    <div className="mx-auto max-w-7xl px-3 sm:px-6 py-6 space-y-6">
      {/* Search Input Bar */}
      <div className="relative flex items-center rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-xs focus-within:ring-2 focus-within:ring-primary/40">
        <Search className="h-5 w-5 text-muted-foreground mr-3 shrink-0" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search markets (Ruto, Gor Mahia, KCB, BTC, YouTube views…)"
          className="w-full bg-transparent text-sm sm:text-base text-foreground placeholder:text-muted-foreground outline-none"
        />
        {q && (
          <button
            onClick={() => setQ("")}
            className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Categories Horizontal Carousel */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {allCategories.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-all",
              cat === c
                ? "bg-foreground text-background font-bold shadow-xs"
                : "bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Filter Controls: Status Tabs & Sort Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border/60 pb-3">
        {/* Status Tabs */}
        <div className="flex gap-1 bg-secondary/70 p-1 rounded-xl text-xs font-semibold self-start">
          {(["all", "active", "closed", "resolved", "disputed"] as StatusTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatus(tab)}
              className={cn(
                "capitalize rounded-lg px-2.5 py-1.5 transition-all",
                status === tab
                  ? "bg-card text-foreground shadow-xs font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Sort Sorters */}
        <div className="flex items-center gap-1.5 text-xs self-end sm:self-center">
          <span className="text-muted-foreground font-medium flex items-center gap-1">
            <SlidersHorizontal className="h-3 w-3" /> Sort:
          </span>
          {(["trending", "closing", "new"] as SortOption[]).map((s) => (
            <button
              key={s}
              onClick={() => setSort(s)}
              className={cn(
                "capitalize rounded-md px-2.5 py-1 transition-colors font-medium",
                sort === s
                  ? "bg-primary/15 text-primary font-bold"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
              )}
            >
              {s === "closing" ? "Closing Soon" : s === "new" ? "Newest" : "Trending"}
            </button>
          ))}
        </div>
      </div>

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>{filtered.length} {filtered.length === 1 ? "market" : "markets"} found</span>
        {q && <span>Showing results for "{q}"</span>}
      </div>

      {/* Grid of Results */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center space-y-2">
          <p className="text-sm font-semibold text-muted-foreground">No markets match your search criteria.</p>
          <button
            onClick={() => { setQ(""); setCat("All"); setStatus("all"); }}
            className="text-xs text-primary font-bold hover:underline"
          >
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-3.5 lg:grid-cols-4 lg:gap-4">
          {filtered.map((m) => (
            <MarketCard key={m.id} m={m} />
          ))}
        </div>
      )}
    </div>
  );
}

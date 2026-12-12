import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageSquare, ExternalLink, ThumbsUp, Flame, CheckCircle2 } from "lucide-react";
import { fmtCompact } from "@/lib/markets";

export interface NewsPost {
  id: string;
  source: string;
  title: string;
  summary: string;
  publishedAt: string;
  sourceUrl: string;
  attachedMarketId?: string;
  attachedMarketTitle?: string;
  attachedOdds?: string;
  bullishCount: number;
  bearishCount: number;
  commentsCount: number;
}

export function NewsFeedCard({ post }: { post: NewsPost }) {
  const [sentiment, setSentiment] = useState<"bullish" | "bearish" | null>(null);
  const [bulls, setBulls] = useState(post.bullishCount);
  const [bears, setBears] = useState(post.bearishCount);

  const handleVote = (type: "bullish" | "bearish") => {
    if (sentiment === type) return;
    if (type === "bullish") {
      setBulls((n) => n + 1);
      if (sentiment === "bearish") setBears((n) => Math.max(0, n - 1));
    } else {
      setBears((n) => n + 1);
      if (sentiment === "bullish") setBulls((n) => Math.max(0, n - 1));
    }
    setSentiment(type);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-xs space-y-3">
      {/* Meta Row */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="font-semibold text-primary flex items-center gap-1">
          <CheckCircle2 className="size-3 text-blue-500" />
          {post.source}
        </span>
        <span>{post.publishedAt}</span>
      </div>

      {/* Headline & Summary */}
      <div>
        <h2 className="text-sm font-bold text-foreground leading-snug">
          {post.title}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
          {post.summary}
        </p>
      </div>

      {/* Attached Prediction Market (if any) */}
      {post.attachedMarketId && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
              ⚡ Prediction Market Attached
            </span>
            <span className="text-xs font-semibold truncate block text-foreground">
              {post.attachedMarketTitle}
            </span>
          </div>
          <Link
            to="/market/$id"
            params={{ id: post.attachedMarketId }}
            className="shrink-0 px-2.5 py-1 rounded-md bg-primary text-primary-foreground text-xs font-bold shadow hover:opacity-90"
          >
            Bet ({post.attachedOdds || "2.10x"})
          </Link>
        </div>
      )}

      {/* Click-First Sentiment Pills */}
      <div className="flex items-center justify-between border-t border-border/40 pt-2.5 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleVote("bullish")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border transition-all ${
              sentiment === "bullish"
                ? "border-emerald-500 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
            }`}
          >
            <ThumbsUp className="size-3" />
            <span>Bullish ({fmtCompact(bulls)})</span>
          </button>
          <button
            type="button"
            onClick={() => handleVote("bearish")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-bold border transition-all ${
              sentiment === "bearish"
                ? "border-red-500 bg-red-500/20 text-red-600 dark:text-red-400"
                : "border-border bg-muted/40 text-muted-foreground hover:text-foreground"
            }`}
          >
            <Flame className="size-3" />
            <span>Bearish ({fmtCompact(bears)})</span>
          </button>
        </div>

        <div className="flex items-center gap-3 text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-medium">
            <MessageSquare className="size-3" /> {post.commentsCount}
          </span>
          <a
            href={post.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground"
            title="Read Source"
          >
            <ExternalLink className="size-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
}

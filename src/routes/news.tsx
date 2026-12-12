import { createFileRoute } from "@tanstack/react-router";
import { NewsFeedCard, NewsPost } from "@/components/news/NewsFeedCard";

export const Route = createFileRoute("/news")({
  head: () => ({
    meta: [
      { title: "Kenya Live News & Prediction Debates | Polka" },
      { name: "description", content: "Real-time Kenyan headlines with peer-to-peer sentiment polls and attached prediction markets." },
      { property: "og:title", content: "Polka News & Debates" },
      { property: "og:description", content: "Kenya's prediction-linked real-time news desk." },
    ],
  }),
  component: NewsPage,
});

const INITIAL_NEWS: NewsPost[] = [
  {
    id: "news-1",
    source: "Citizen Digital",
    title: "CBK Retains Benchmark Rate at 12.75% as Inflation Cools",
    summary: "The Central Bank of Kenya Monetary Policy Committee met today and resolved to hold the benchmark policy rate steady amid currency stability.",
    publishedAt: "25m ago",
    sourceUrl: "https://citizen.digital/business",
    attachedMarketId: "safaricom-target-close",
    attachedMarketTitle: "Will Safaricom close above 33.50 KES today?",
    attachedOdds: "1.92x",
    bullishCount: 142,
    bearishCount: 23,
    commentsCount: 18,
  },
  {
    id: "news-2",
    source: "KBC National",
    title: "Kenya Meteorological Dept Issues Heavy Rainfall Advisory for Nairobi and Western Counties",
    summary: "Weatherman predicts precipitation exceeding 20mm over the next 48 hours across the Lake Victoria basin and Highlands.",
    publishedAt: "1h ago",
    sourceUrl: "https://meteo.go.ke",
    attachedMarketId: "nairobi-rain-live",
    attachedMarketTitle: "Will it rain >= 2.0mm in Nairobi today?",
    attachedOdds: "1.85x",
    bullishCount: 312,
    bearishCount: 64,
    commentsCount: 45,
  },
  {
    id: "news-3",
    source: "Capital FM",
    title: "Wakadinali Set New Record as Album Crosses 20 Million Streams",
    summary: "Kenyan drill trio Wakadinali officially crossed the 20 million streams milestone across digital platforms.",
    publishedAt: "3h ago",
    sourceUrl: "https://capitalfm.co.ke/entertainment",
    bullishCount: 520,
    bearishCount: 12,
    commentsCount: 67,
  },
];

function NewsPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-black tracking-tight text-foreground sm:text-2xl">
          Live News & Sentiment
        </h1>
        <p className="text-xs text-muted-foreground">
          Verified Kenyan headlines with peer-to-peer sentiment polls and attached prediction markets.
        </p>
      </div>

      <div className="space-y-3 pt-2">
        {INITIAL_NEWS.map((post) => (
          <NewsFeedCard key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}

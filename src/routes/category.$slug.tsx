import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { mapDbMarket, upsertMarket, type Market } from "@/lib/markets";
import { MarketCard } from "@/components/polka/MarketCard";

const CATEGORY_COPY: Record<string, { name: string; description: string }> = {
  politics: {
    name: "Politics",
    description:
      "Trade Yes/No prediction markets on Kenyan politics, 2027 elections, policy decisions, and approval ratings in KES with M-Pesa.",
  },
  sports: {
    name: "Sports",
    description:
      "Predict football and sports outcomes including FKF Premier League, EPL, and major derbies. Trade in Kenyan Shillings via M-Pesa.",
  },
  economy: {
    name: "Economy",
    description:
      "Trade Kenyan economy markets on USD/KES exchange rates, inflation, interest rates, and business milestones in KES.",
  },
  crypto: {
    name: "Crypto",
    description:
      "Trade crypto price and milestone prediction markets in Kenyan Shillings with instant M-Pesa deposits and payouts.",
  },
  weather: {
    name: "Weather",
    description:
      "Predict Nairobi and Kenya weather events, rainfall thresholds, and climate outcomes in KES on Polka.",
  },
};

function toSlug(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export const Route = createFileRoute("/category/$slug")({
  loader: async ({ params }) => {
    const slug = toSlug(params.slug);
    if (!slug) throw notFound();

    const { data } = await supabase
      .from("markets")
      .select("*")
      .eq("is_public", true)
      .in("state", ["open", "closed", "resolved"])
      .order("updated_at", { ascending: false })
      .limit(200);

    const all = (data ?? []).map((row) => {
      const m = mapDbMarket(row);
      upsertMarket(m);
      return m;
    });

    const matches = all.filter((m) => toSlug(m.category) === slug);
    const known = CATEGORY_COPY[slug];
    if (!known && matches.length === 0) throw notFound();

    const name = known?.name ?? matches[0]?.category ?? slug;
    const description =
      known?.description ??
      `Trade ${name} prediction markets on Polka in Kenyan Shillings (KES) with M-Pesa deposits and zero-markup withdrawals (min KES 20).`;

    const openMarkets = matches.filter((m) => m.state === "open");
    return { slug, name, description, markets: openMarkets };
  },

  head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Category not found | Polka" },
          { name: "robots", content: "noindex" },
        ],
      };
    }

    const url = `https://polka.co.ke/category/${loaderData.slug}`;
    const title = `${loaderData.name} Prediction Markets in Kenya | Polka`;

    return {
      meta: [
        { title },
        { name: "description", content: loaderData.description },
        { property: "og:title", content: title },
        { property: "og:description", content: loaderData.description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: loaderData.description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Markets", item: "https://polka.co.ke/" },
              { "@type": "ListItem", position: 2, name: loaderData.name, item: url },
            ],
          }),
        },
      ],
    };
  },

  component: CategoryPage,
});

function CategoryPage() {
  const { name, description, markets } = Route.useLoaderData();

  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">
      <Link
        to="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        All markets
      </Link>

      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {name} Prediction Markets
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </header>

      {markets.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">
            No open {name.toLowerCase()} markets right now.
          </p>
          <Link to="/" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
            Browse all active markets
          </Link>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {markets.map((m: Market) => (
            <MarketCard key={m.id} m={m} />
          ))}
        </div>
      )}
    </main>
  );
}

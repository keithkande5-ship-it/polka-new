import { useEffect, useMemo, useState } from "react";
import { markets, useMarketsVersion, type Market } from "@/lib/markets";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Thumb } from "./ui";

export type PromoBannerItem = {
  id: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
  image: string;
  mark: string;
  gradient: "ruby" | "cobalt" | "violet" | "teal";
  textTone: "light" | "dark";
  active: boolean;
  vignette: boolean;
  shadow: boolean;
  marketId?: string;
};

const gradients: PromoBannerItem["gradient"][] = ["ruby", "cobalt", "violet", "teal"];

export function buildMarketPromoDefaults(source: Market[]): PromoBannerItem[] {
  return source
    .filter((market) => market.state === "open")
    .slice(0, 4)
    .map((market, index) => ({
      id: `market-${market.id}`,
      title: market.question,
      subtitle: market.category,
      cta: "View market",
      href: `/market/${encodeURIComponent(market.id)}`,
      image: market.thumb.img?.startsWith("https://") ? market.thumb.img : "",
      mark: market.thumb.text,
      gradient: gradients[index % gradients.length] ?? "ruby",
      textTone: "light",
      active: true,
      vignette: true,
      shadow: true,
      marketId: market.id,
    }));
}
export type PromoMarketInput = {
  id: string;
  question: string;
  category: string;
  image?: string | null;
  mark: string;
};

export function marketToPromo(market: PromoMarketInput, index = 0): PromoBannerItem {
  return {
    id: `market-${market.id}`,
    title: market.question.slice(0, 100),
    subtitle: market.category,
    cta: "View market",
    href: `/market/${encodeURIComponent(market.id)}`,
    image: market.image?.startsWith("https://") ? market.image : "",
    mark: market.mark,
    gradient: gradients[index % gradients.length] ?? "ruby",
    textTone: "light",
    active: true,
    vignette: true,
    shadow: true,
    marketId: market.id,
  };
}

/** Puts a market first in the saved promo banners (max 4) and publishes them. */
export async function addMarketToPromoBanners(market: PromoMarketInput) {
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "promo_banners")
    .maybeSingle();
  const current = Array.isArray(data?.value)
    ? (data.value as unknown as PromoBannerItem[])
    : buildMarketPromoDefaults(markets);
  if (current.some((card) => card.marketId === market.id)) return { added: false };
  const next = [marketToPromo(market, current.length), ...current].slice(0, 4);
  const { error } = await supabase.rpc("save_promo_banners", { p_value: next });
  if (error) throw new Error(error.message);
  return { added: true };
}

function safeHref(href: string) {
  if (href.startsWith("https://")) return href;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  return "/";
}

export function PromoBanner() {
  const [savedCards, setSavedCards] = useState<PromoBannerItem[] | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("polka_cached_promos");
        return cached ? (JSON.parse(cached) as PromoBannerItem[]) : null;
      } catch {
        return null;
      }
    }
    return null;
  });
  const [isReady, setIsReady] = useState(false);
  const marketVersion = useMarketsVersion();
  const marketCards = useMemo(() => buildMarketPromoDefaults(markets), [marketVersion]);

  useEffect(() => {
    let active = true;
    const loadBanners = async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "promo_banners")
        .maybeSingle();
         if (!active) return;
      if (Array.isArray(data?.value)) {
        setSavedCards(data.value as unknown as PromoBannerItem[]);
        try {
          localStorage.setItem("polka_cached_promos", JSON.stringify(data.value));
        } catch {}
      }
      setIsReady(true);
    };
    void loadBanners();


    const channel = supabase
      .channel(`promo-banners-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "site_settings", filter: "key=eq.promo_banners" },
        (payload) => {
          const row = payload.new as unknown as { key?: unknown; value?: unknown };
          if (row["key"] === "promo_banners" && Array.isArray(row["value"])) {
            setSavedCards(row["value"] as PromoBannerItem[]);
          }
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  const cards = (savedCards ?? marketCards).filter((card) => card.active).slice(0, 4);
  if (cards.length === 0) return null;

  return (
    <section aria-label="Featured markets" className="w-full">
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 md:overflow-visible lg:grid-cols-4">
        {cards.map((card) => {
          const market = card.marketId ? markets.find((item) => item.id === card.marketId) : undefined;
          const external = card.href.startsWith("https://");
          const textClass = card.textTone === "dark" ? "promo-copy-dark" : "promo-copy-light";
          const mutedClass = card.textTone === "dark" ? "promo-copy-muted-dark" : "promo-copy-muted-light";
          const imageUrl = card.image.startsWith("https://") ? card.image : "";
          return (
            <a
              key={card.id}
              href={safeHref(card.href)}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={cn(
                "promo-banner group relative flex h-[112px] w-[min(84vw,340px)] shrink-0 snap-start items-center justify-between gap-2 rounded-lg border border-white/15 p-3.5 transition-transform hover:-translate-y-0.5 md:w-auto",
                `promo-banner--${card.gradient}`,
                card.vignette ? "" : "promo-banner--vignette-off",
                card.shadow ? "promo-banner--shadow" : "",
              )}
            >
              <div className={cn("relative z-10 flex min-w-0 flex-1 flex-col justify-between self-stretch", textClass)}>
                <div className="min-w-0">
                  <h2 className="line-clamp-2 text-[13px] font-bold leading-tight md:text-sm">{card.title}</h2>
                  {card.subtitle && <p className={cn("mt-1 line-clamp-1 text-[11px]", mutedClass)}>{card.subtitle}</p>}
                </div>
                <span className={cn("promo-cta inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur-sm transition-opacity group-hover:opacity-90", textClass)}>
                  {card.cta}
                </span>
              </div>
              <div className="promo-art relative z-10 grid size-[68px] shrink-0 place-items-center overflow-hidden rounded-lg border">
                {imageUrl ? (
                  <img src={imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
                ) : market ? (
                  <Thumb m={market} size={64} />
                ) : (
                  <span className={cn("text-xl font-bold", textClass)}>{card.mark || "PK"}</span>
                )}
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}

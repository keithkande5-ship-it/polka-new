import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "@tanstack/react-router";
import { Trophy, Flame, Coins, ChevronRight, Sparkles } from "lucide-react";

export interface DerbySlide {
  id?: string;
  title: string;
  subtitle: string;
  purse: string;
  entry: string;
  timeLeft: string;
  img?: string;
}

const DEFAULT_SLIDES: DerbySlide[] = [
  {
    id: "derby-1",
    title: "Crypto Combo Cup",
    subtitle: "Pick 3 coins. Top 3 gainers take the community purse.",
    purse: "KES 50,000",
    entry: "KES 100",
    timeLeft: "04m 12s",
    img: "https://images.unsplash.com/photo-1639762681485-074b7f938ba0?q=80&w=1200&auto=format&fit=crop",
  },
  {
    id: "derby-2",
    title: "Speedway Sprint",
    subtitle: "Fast 15m crypto rally. Real-time live leaderboard.",
    purse: "KES 25,000",
    entry: "KES 50",
    timeLeft: "08m 40s",
    img: "https://images.unsplash.com/photo-1622979135225-d2ba269bc1cd?q=80&w=1200&auto=format&fit=crop",
  },
];

export function ComboDerbyCard({
  slides: initialSlides,
}: {
  slides?: DerbySlide[];
}) {
  const navigate = useNavigate();
  const [dbSlides, setDbSlides] = useState<DerbySlide[]>(initialSlides || DEFAULT_SLIDES);
  const [currentSlide, setCurrentSlide] = useState(0);

  // Load and subscribe to live admin-saved derby banners
  useEffect(() => {
    let active = true;
    const fetchBanners = async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "derby_banners")
        .maybeSingle();

      if (!active) return;
      if (!error && Array.isArray(data?.value) && data.value.length > 0) {
        setDbSlides(data.value as DerbySlide[]);
      }
    };

    void fetchBanners();

    const channel = supabase
      .channel("derby-banners-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "site_settings", filter: "key=eq.derby_banners" },
        (payload: any) => {
          if (Array.isArray(payload.new?.value) && payload.new.value.length > 0) {
            setDbSlides(payload.new.value as DerbySlide[]);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  const activeSlides = dbSlides && dbSlides.length > 0 ? dbSlides : DEFAULT_SLIDES;

  // Auto-slide carousel every 4.5 seconds
  useEffect(() => {
    if (activeSlides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % activeSlides.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [activeSlides.length]);

  const active = activeSlides[currentSlide] ?? activeSlides[0];

  const handleClick = () => {
    navigate({ to: "/derby" });
  };

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label={`Enter Crypto Derby: ${active.title}`}
      className="group relative flex min-h-[160px] cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-primary/30 bg-card p-4 shadow-sm transition-all duration-200 hover:border-primary hover:shadow-md"
    >
      {/* Background Image with Smooth Light & Dark Vignette */}
      {active.img ? (
        <div className="absolute inset-0 z-0">
          <img
            src={active.img}
            alt={active.title}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          {/* Subtle vignette gradient preserving text contrast in both light and dark modes */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/30 dark:from-background dark:via-background/85 dark:to-background/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent" />
        </div>
      ) : (
        <div className="absolute inset-0 z-0 bg-gradient-to-br from-primary/10 via-card to-secondary/30" />
      )}

      {/* Top Badges & Live Status */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-primary shadow-xs backdrop-blur-xs">
            <Flame className="size-3 text-primary animate-pulse" />
            <span>Derby Live</span>
          </span>
          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 backdrop-blur-xs">
            Top 3 Paid
          </span>
        </div>

        <div className="rounded-lg bg-background/90 px-2 py-0.5 text-[11px] font-mono font-bold text-foreground shadow-xs border border-border/40 backdrop-blur-xs">
          {active.timeLeft}
        </div>
      </div>

      {/* Title & Purse Details */}
      <div className="relative z-10 my-2 space-y-1">
        <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
          <Trophy className="size-3.5 text-amber-500" />
          <span className="font-mono font-black text-foreground">{active.purse} Purse</span>
          <span>•</span>
          <span className="text-primary font-bold">{active.entry} Entry</span>
        </div>
        <h3 className="text-sm font-black text-foreground line-clamp-1 group-hover:text-primary transition-colors">
          {active.title}
        </h3>
        <p className="text-[11px] text-muted-foreground line-clamp-1">
          {active.subtitle}
        </p>
      </div>

      {/* Bottom CTA Row & Carousel Dots at Bottom-Right */}
      <div className="relative z-10 flex items-center justify-between pt-1">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform">
          <span>Enter Arena</span>
          <ChevronRight className="size-3.5" />
        </span>

        {/* Carousel Swipe Dots at Bottom Right */}
        {activeSlides.length > 1 && (
          <div className="flex items-center gap-1 rounded-full bg-background/80 px-2 py-1 shadow-xs border border-border/30 backdrop-blur-xs">
            {activeSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentSlide(idx);
                }}
                className={`transition-all duration-300 rounded-full ${
                  currentSlide === idx
                    ? "h-1.5 w-4 bg-primary"
                    : "h-1.5 w-1.5 bg-muted-foreground/40 hover:bg-muted-foreground"
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

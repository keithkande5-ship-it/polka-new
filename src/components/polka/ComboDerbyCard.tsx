import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "@tanstack/react-router";

export interface DerbySlide {
  id?: string;
  title: string;
  subtitle: string;
  purse: string;
  entry: string;
  timeLeft: string;
  img?: string;
}

export function ComboDerbyCard({
  slides: initialSlides,
}: {
  slides?: DerbySlide[];
}) {
  const navigate = useNavigate();
  const [dbSlides, setDbSlides] = useState<DerbySlide[]>(initialSlides ?? []);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [loading, setLoading] = useState(!initialSlides || initialSlides.length === 0);


  useEffect(() => {
    let active = true;
    const fetchBanners = async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "derby_banners")
        .maybeSingle();

      if (!active) return;
      if (!error && Array.isArray(data?.value)) {
        setDbSlides(data.value as unknown as DerbySlide[]);
           }
      setLoading(false);


    };

    void fetchBanners();

    const channel = supabase
      .channel("derby-banners-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "site_settings", filter: "key=eq.derby_banners" },
        (payload: any) => {
          if (Array.isArray(payload.new?.value)) {
            setDbSlides(payload.new.value as DerbySlide[]);
          }
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, []);

  const activeSlides = dbSlides.filter((slide) => (slide.img ?? "").trim().length > 0);

  useEffect(() => {
    if (activeSlides.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentSlide((previous) => (previous + 1) % activeSlides.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [activeSlides.length]);

   if (loading) {
    return (
      <div className="relative h-[160px] w-full overflow-hidden rounded-xl border border-border/60 bg-muted/40 shadow-sm sm:h-[184px]">
        <div className="size-full animate-pulse bg-gradient-to-r from-muted/30 via-muted/60 to-muted/30" />
      </div>
    );
  }

  const active = activeSlides[currentSlide] ?? activeSlides[0];
  if (!active) return null;


    const handleClick = () => {
    // Keeps banner static on page; reloads view on tap
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label="Open Crypto Derby competitions"
      className="group relative h-[160px] w-full cursor-pointer overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm transition-colors hover:border-primary/60 sm:h-[184px]"
    >
      <img
        src={active.img}
        alt="Crypto Derby competition"
        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
      />

      {activeSlides.length > 1 && (
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-full border border-border/50 bg-background/85 px-2.5 py-1 shadow-sm backdrop-blur-sm">
          {activeSlides.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setCurrentSlide(index);
              }}
              className={`rounded-full transition-all duration-300 ${
                currentSlide === index ? "h-1.5 w-4 bg-primary" : "size-1.5 bg-muted-foreground/50"
              }`}
              aria-label={`Show Derby image ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

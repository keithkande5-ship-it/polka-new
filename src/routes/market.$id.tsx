import whatsappAsset from "@/assets/whatsapp.jpeg.asset.json";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Image as ImageIcon } from "lucide-react";
import { useLiveCryptoPrice } from "@/lib/crypto";
import xAsset from "@/assets/x.png.asset.json";
import telegramAsset from "@/assets/telegram.png.asset.json";
import tiktokAsset from "@/assets/tiktok.jpeg.asset.json";
import { RulesNewsTabs } from "@/components/polka/RulesNewsTabs";
import { EatRounds, EatTargetBar } from "@/components/polka/EatPanels";
import { WhatsAppIcon } from "@/components/polka/WhatsAppIcon";
import { referralLink } from "@/lib/site";
import { useMemo, useState, useEffect, useRef } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  CloudRain,
  ExternalLink,
  Gavel,
  Loader2,
  Lock,
  MessageSquare,
  ShieldCheck,
  ThumbsUp,
  Share2,
  X,
} from "lucide-react";
import {
  fmtCompact,
  fmtKES,
  fmtOutcome,
  fmtResolveEta,
  flatHistory,
  getLiveHistory,
  genHistory,
  mirrorHistory,
  getMarket,
  hashId,
  markets,
  positionResolveAt,
  useMarketsVersion,
  type Comment,
  type Market,
  type Proposed,
  toMultiplier,
  useMarket,
} from "@/lib/markets";
import { DISPUTE_FEE, DISPUTE_WINDOW_MS } from "@/lib/trading-rules";
import { useStore } from "@/lib/store";
import { useMarketNews } from "@/lib/admin";
import { ChartWatermark, StepChart } from "@/components/polka/StepChart";
import { TradePanel } from "@/components/polka/TradePanel";
import { Btn3D, Crest, Thumb } from "@/components/polka/ui";
import { Odometer } from "@/components/polka/Odometer";
import { Avatar } from "@/components/polka/AccountUI";
import { useConnectionStatus } from "@/lib/crypto";
import { lastPrice } from "@/lib/eat-markets";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { appendReply, fetchLiveComments, insertMarketComment, readMarketComments, saveMarketComments } from "@/lib/market-comments";
import { outcomeTone } from "@/lib/market-presentation";
import { MarketClosed } from "@/components/polka/MarketClosed";
import { mapDbMarket, upsertMarket } from "@/lib/markets";
import { Countdown, ResponsiveModal } from "@/components/polka/Countdown";

export const Route = createFileRoute("/market/$id")({
  loader: async ({ params }) => {
    let m = getMarket(params.id);
    if (!m) {
      const { data } = await supabase.from("markets").select("*").eq("id", params.id).maybeSingle();
      if (data) {
        const loaded = mapDbMarket(data);
        upsertMarket(loaded);
        m = loaded;
      }
    }
    if (!m) throw notFound();
    return { id: m.id, question: m.question, category: m.category, yes: Math.round((m.outcomes[0]?.prob ?? 0.5) * 100), lead: m.outcomes[0]?.label ?? "Yes" };
  },

   head: ({ loaderData }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Market unavailable | Polka" },
          { name: "robots", content: "noindex" },
        ],
        links: [],
      };
    }

    const marketUrl = `https://polka.co.ke/market/${loaderData.id}`;
    const ogImageUrl = `https://polka.co.ke/api/og?id=${loaderData.id}&v=${loaderData.yes}`;

    return {
      meta: [
        { title: `${loaderData.question} | Polka` },
        {
          name: "description",
          content: `${loaderData.lead} at ${loaderData.yes}% on Polka. Trade this ${loaderData.category.toLowerCase()} market with instant M-Pesa deposits.`,
        },
        // Open Graph tags (Telegram, WhatsApp, Facebook, LinkedIn, Discord)
        { property: "og:site_name", content: "Polka" },
        { property: "og:type", content: "website" },
        { property: "og:url", content: marketUrl },
        { property: "og:title", content: `${loaderData.question} | Polka` },
        {
          property: "og:description",
          content: `${loaderData.lead} ${loaderData.yes}% chance · ${loaderData.category} on Polka. Live odds, instant M-Pesa trades.`,
        },
        { property: "og:image", content: ogImageUrl },
        { property: "og:image:secure_url", content: ogImageUrl },
        { property: "og:image:type", content: "image/png" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: `${loaderData.question} live odds card` },
        // Twitter / X card tags
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: "@polkake" },
        { name: "twitter:title", content: `${loaderData.question} | Polka` },
        {
          name: "twitter:description",
          content: `${loaderData.lead} ${loaderData.yes}% chance on Polka. Instant M-Pesa payouts.`,
        },
        { name: "twitter:image", content: ogImageUrl },
      ],
           links: [{ rel: "canonical", href: marketUrl }],
    };
  },
  component: MarketPage,
});
function CommentItem({ c, depth = 0, marketId, onReply }: { c: Comment; depth?: number; marketId: string; onReply: (parentId: string, reply: Comment) => void }) {
  const [open, setOpen] = useState(true);
  const { setPublicTrader, user, openAuth } = useStore();
  const [reply, setReply] = useState("");
  const [replying, setReplying] = useState(false);
  const [liked, setLiked] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(`polka_like_${c.id}`) === "true";
  });
  const [likeCount, setLikeCount] = useState(c.likes);

  const toggleLike = () => {
    if (!user) return openAuth();
    const next = !liked;
    setLiked(next);
    setLikeCount((prev) => prev + (next ? 1 : -1));
    localStorage.setItem(`polka_like_${c.id}`, String(next));
  };

  const yes = c.stake && ["Yes", "Kenya", "Ruto", "Gor", "Arsenal"].includes(c.stake.side);
  const gifMatch = c.text.match(/\[gif:(https?:\/\/[^\]]+)\]/);
  const cleanText = c.text.replace(/\[gif:https?:\/\/[^\]]+\]/, "").trim();

  return (
    <div className={cn(depth > 0 && "ml-4 border-l pl-4")}>
      <div className="py-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Avatar handle={c.user} size="h-6 w-6" />
          <Btn3D
            onClick={() => setPublicTrader(c.user)}
            className="h-7 bg-transparent px-1 text-xs"
          >
            @{c.user}
          </Btn3D>
          {c.stake && (
            <span
              className={cn(
                "num rounded px-1.5 py-0.5 text-[11px] font-bold",
                yes ? "bg-up/15 text-up" : "bg-down/15 text-down",
              )}
            >
              [{c.stake.side.toUpperCase()} @{" "}
              {Math.round(
                (getMarket(marketId)?.outcomes.find((o) => o.label === c.stake?.side)?.prob ??
                  0.5) * 100,
              )}
              %]
            </span>
          )}
          <span className="text-xs text-muted-foreground">{c.ago}</span>
        </div>
        {cleanText && <p className="mt-1.5 pl-8 text-sm text-foreground/90">{cleanText}</p>}
        {gifMatch?.[1] && (
          <div className="mt-2 pl-8 max-w-xs overflow-hidden rounded-xl border border-border/50">
            <img src={gifMatch[1]} alt="GIF" className="w-full h-auto object-cover max-h-48" loading="lazy" />
          </div>
        )}
        <div className="mt-1.5 flex gap-4 pl-8 text-xs text-muted-foreground">
          <button
            onClick={toggleLike}
            className={cn("flex items-center gap-1 transition-colors", liked ? "text-primary font-bold" : "hover:text-foreground")}
          >
            <ThumbsUp className={cn("h-3.5 w-3.5", liked && "fill-primary")} />{" "}
            <span className="num">{likeCount}</span>
          </button>
          <button
            onClick={() => {
              if (!user) return openAuth();
              setReplying((v) => !v);
            }}
            className="hover:text-foreground"
          >
            Reply
          </button>
          {c.replies?.length ? (
            <button onClick={() => setOpen(!open)} className="hover:text-foreground">
              {open ? "Hide" : `Show ${c.replies.length}`} replies
            </button>
          ) : null}
        </div>
      </div>
      {replying && (
        <div className="ml-8 flex gap-2 pb-3">
          <input
            aria-label={`Reply to ${c.user}`}
            className="input-field min-w-0 text-sm"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Write a reply…"
          />
          <Btn3D
            className="h-10 px-3 text-xs"
            disabled={!reply.trim()}
            onClick={() => {
              if (!user) return openAuth();
              onReply(c.id, {
                  id: crypto.randomUUID(),
                  user: user.handle,
                  text: reply.trim(),
                  ago: "now",
                  likes: 0,
              });
              setOpen(true);
              setReply("");
              setReplying(false);
            }}
          >
            Reply
          </Btn3D>
        </div>
      )}
      {open &&
        c.replies?.map((r) => (
          <CommentItem key={r.id} c={r} depth={depth + 1} marketId={marketId} onReply={onReply} />
        ))}
    </div>
  );
}

function useNowTick(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(i);
  }, [ms]);
  return now;
}

function ProposedBanner({ proposed, onDispute }: { proposed: Proposed; onDispute: () => void }) {
  const now = useNowTick();
  const left = Math.max(0, DISPUTE_WINDOW_MS - (now - proposed.at));
  const open = now - proposed.at < DISPUTE_WINDOW_MS;
  return (
    <div className="rounded-xl border border-chart-4/40 bg-chart-4/10 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Gavel className="h-4 w-4 shrink-0 text-chart-4" />
        <span>
          <b>Proposed outcome: {proposed.outcome}</b>
        </span>
        <span className="num ml-auto text-xs font-semibold text-chart-4">
          {open
            ? `Dispute window closes in ${Math.floor(left / 60000)}:${String(
                Math.floor((left % 60000) / 1000),
              ).padStart(2, "0")}`
            : "Dispute window closed"}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-3">
        {proposed.evidenceUrl && (
          <a
            href={proposed.evidenceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs underline"
          >
            View evidence <ExternalLink className="h-3 w-3" />
          </a>
        )}
        {open && (
          <Btn3D variant="surface" className="h-9 px-3 text-xs" onClick={onDispute}>
            <Gavel className="h-3.5 w-3.5" /> File a dispute (KES {DISPUTE_FEE})
          </Btn3D>
        )}
      </div>
    </div>
  );
}

function MarketPage() {
  const { id } = Route.useLoaderData();
  const m = useMarket(id);

  if (!m || !m.outcomes || m.outcomes.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-24 text-center">
        <div className="inline-block size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="mt-4 text-sm text-muted-foreground">Loading market details...</p>
      </div>
    );
  }

  return <MarketPageContent m={m} id={id} />;
}

function MarketPageContent({ m, id }: { m: Market; id: string }) {
  const adminNews = useMarketNews(id);
  const { slip, openSlip, positions, user, openAuth, balance, adjustBalance, setSlipDocked } =
    useStore();
  const [sel, setSel] = useState(m.outcomes[0]?.id ?? "o0");
  const [view, setView] = useState<string>("all");
  const [chartOpen, setChartOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [dispute, setDispute] = useState({ reason: "", proof: "" });
  const [draft, setDraft] = useState("");
  const [gifOpen, setGifOpen] = useState(false);
  const [gifSearch, setGifSearch] = useState("");
  const [comments, setComments] = useState(m?.comments ?? []);

  const [resolutionModalOpen, setResolutionModalOpen] = useState(false);
  const [resOutcome, setResOutcome] = useState("");
  const [resProof, setResProof] = useState("");
  const [resNotes, setResNotes] = useState("");
  const [resSubmitting, setResSubmitting] = useState(false);
   const [liveWeatherVal, setLiveWeatherVal] = useState<number | null>(null);
  const [weatherUnavailable, setWeatherUnavailable] = useState(false);
   const [liveSocialMetric, setLiveSocialMetric] = useState<number | null>(null);
  const [socialSyncing, setSocialSyncing] = useState(false);
  const [socialRefreshPill, setSocialRefreshPill] = useState<string | null>(null);
  const [liveVersus, setLiveVersus] = useState<Market["versus"] | null>(null);

  const fmtRefreshIn = (iso?: string) => {
    if (!iso) return null;
    const ms = new Date(iso).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const mins = Math.ceil(ms / 60000);
    if (mins >= 60) return `Refreshing in ${Math.ceil(mins / 60)}h`;
    return `Refreshing in ${mins}m`;
  };

  // Sync social metrics with feedback and outcome updating
  useEffect(() => {
    if (!m?.social || m.state !== "open") return;
    let mounted = true;
    const pendingRefresh = fmtRefreshIn(m.social.syncRetryAfter ?? m.social.syncLockUntil);
    setSocialRefreshPill(pendingRefresh);
    setSocialSyncing(true);

    import("@/lib/social.functions").then(({ syncSocialMarket }) => {
      syncSocialMarket({ data: { marketId: m.id } })
        .then((res: any) => {
          if (!mounted) return;
          if (res?.status === "updated" && res?.social?.current != null) {
            setLiveSocialMetric(Number(res.social.current));
            setSocialRefreshPill(null);
          } else if (res?.status === "cooldown") {
            setSocialRefreshPill(
              fmtRefreshIn(res?.retryAfter ?? res?.nextSyncAt ?? m.social?.syncLockUntil) ?? "Refreshing soon",
            );
          } else if (res?.status === "provider_error" || res?.status === "fetch_failed") {
            setSocialRefreshPill("Refreshing in 15m");
          }
        })
        .catch(() => {
          if (mounted) setSocialRefreshPill("Refreshing soon");
        })
        .finally(() => {
          if (mounted) setSocialSyncing(false);
        });
    });

    return () => {
      mounted = false;
    };
  }, [m?.id, m?.state, Boolean(m?.social)]);
  useEffect(() => {
    if (!m?.versus || m.state !== "open") return;
    let mounted = true;
    import("@/lib/social.functions").then(({ syncVersusMarket }) => {
      syncVersusMarket({ data: { marketId: m.id } })
        .then((res: any) => {
          if (!mounted) return;
          if (res?.status === "updated" && res?.versus) {
            setLiveVersus(res.versus);
          }
        })
        .catch(() => {});
    });
    return () => {
      mounted = false;
    };
  }, [m?.id, m?.state]);


  // Live Open-Meteo AWS feed with periodic 60s polling and error state
  useEffect(() => {
    if (!m?.weather || m.state !== "open") return;
    let timer: NodeJS.Timeout;
    let mounted = true;

    const cityCoords: Record<string, { lat: number; lon: number }> = {
      nairobi: { lat: -1.286389, lon: 36.817223 },
      mombasa: { lat: -4.043477, lon: 39.668206 },
      kisumu: { lat: -0.102212, lon: 34.761713 },
      nakuru: { lat: -0.303099, lon: 36.080026 },
      eldoret: { lat: 0.514277, lon: 35.26978 },
      nyeri: { lat: -0.42013, lon: 36.94759 },
    };

    const fetchWeather = async () => {
      try {
        const key = (m.weather?.city || "nairobi").toLowerCase().trim();
        const coords = cityCoords[key] ?? cityCoords["nairobi"]!;
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}&current=temperature_2m,precipitation,wind_speed_10m&timezone=Africa/Nairobi`
        );
        if (!res.ok) throw new Error("Open-Meteo response not ok");
        const data = await res.json();
        const cur =
          m.weather?.metric === "temperature"
            ? data.current?.temperature_2m
            : m.weather?.metric === "wind"
            ? data.current?.wind_speed_10m
            : data.current?.precipitation;

        if (mounted && typeof cur === "number" && Number.isFinite(cur)) {
          setLiveWeatherVal(cur);
          setWeatherUnavailable(false);
        }
      } catch {
        if (mounted) setWeatherUnavailable(true);
      }
    };

    fetchWeather();
    timer = setInterval(fetchWeather, 60000);

    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [m?.id, m?.weather?.city, m?.weather?.metric, m?.state]);



  useEffect(() => {
    if (!m) return;
    setComments(readMarketComments(m.id, m.comments));
    fetchLiveComments(m.id).then((live) => {
      if (live.length > 0) {
        setComments(live);
        saveMarketComments(m.id, live);
      }
    });
    setSel(m.outcomes?.[0]?.id ?? "");
    setView("all");
    setDraft("");
  }, [m?.id]);

  const updateComments = (next: Comment[]) => {
    setComments(next);
    if (!saveMarketComments(m.id, next)) toast.error("Comments could not be saved on this device.");
  };
  // Dock the order ticket into the right rail on desktop — no floating dialog here.
  useEffect(() => {
    setSlipDocked(true);
    return () => setSlipDocked(false);
  }, [setSlipDocked]);
  if (!m || !m.outcomes || m.outcomes.length === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center">
        <div className="inline-block size-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="mt-4 text-sm text-muted-foreground">Loading market details...</p>
      </div>
    );
  }

  const selected = slip?.marketId === m.id ? slip.outcomeId : sel;
  const o = m.outcomes.find((x) => x.id === selected) ?? m.outcomes[0]!;
  const idx = Math.max(0, m.outcomes.indexOf(o));
  const binary = m.outcomes.length === 2;
  const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
  const color = binary
    ? idx === 1
      ? "var(--down)"
      : "var(--up)"
    : (colors[idx % 4] ?? "var(--chart-1)");
  const state = m.state ?? "open";
  const settled = state === "settled";
  const winner = m.finalOutcome;
  const chartProb = settled ? (o.label === winner ? 1 : 0) : o.prob;
  // Binary markets derive both curves from one Yes series so No mirrors it exactly.
  const yesHistory = useMemo(
    () => {
      if (!binary) return [];
      if (m.eat) {
        const live = getLiveHistory(m.id);
        return live.length > 1 ? live : flatHistory(m.outcomes[0]!.prob);
      }
      return genHistory(hashId(m.id + m.outcomes[0]!.id), m.outcomes[0]!.prob);
    },
    [binary, m.id, m.outcomes, m.eat],
  );
  const data = useMemo(
    () =>
      settled || (m.flat && !m.eat)
        ? flatHistory(chartProb)
        : binary
          ? idx === 0
            ? yesHistory
            : mirrorHistory(yesHistory)
          : genHistory(hashId(m.id + o.id), chartProb),
    [m.id, o, m.flat, settled, chartProb, binary, idx, yesHistory],
  );
  const lines = useMemo(() => {
    if (settled || view !== "all") return [];
    if (binary) {
      const other = m.outcomes[1 - idx]!;
      return [
        {
          label: other.label,
          data: idx === 0 ? mirrorHistory(yesHistory) : yesHistory,
          color: idx === 0 ? "var(--down)" : "var(--up)",
        },
      ];
    }
    return m.outcomes
      .filter((x) => x.id !== o.id)
      .map((x) => ({
        label: x.label,
        data: genHistory(hashId(m.id + x.id), x.prob),
        color: colors[m.outcomes.indexOf(x) % 4] ?? "var(--chart-1)",
      }));
  }, [m.id, m.outcomes, o, idx, binary, view, settled, yesHistory]);
   const headRef = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const [navH, setNavH] = useState(57);
  useEffect(() => {
    const onScroll = () => {
      setDocked(window.scrollY > 240);
      // The global navbar is taller on phones (second row), so dock right beneath it.
      const h = document.querySelector("header")?.getBoundingClientRect().height;
      if (h) setNavH(Math.round(h));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const myStake = positions.filter((p) => p.marketId === m.id && p.status === "open");
  const { status: conn, retry: retryConn } = useConnectionStatus();
  const now = useNowTick(30_000);
  const shareMult = toMultiplier(o.prob, undefined, m.volume);
  const shareUrl = referralLink(user?.handle, `/market/${m.id}`);
  const shareText = `${m.question} — ${o.label.toUpperCase()} pays ${shareMult.toFixed(2)}x · KES 1,000 returns ${fmtKES(1000 * shareMult, 2)}`;

  const pick = (oid: string) => {
    setSel(oid);
    setView(oid);
    if (state === "open") openSlip(m.id, oid);
  };

  const submitDispute = () => {
    if (!user) return openAuth();
    if (balance < DISPUTE_FEE) {
      toast.error(`Filing a dispute needs at least ${fmtKES(DISPUTE_FEE)} balance.`);
      return;
    }
    adjustBalance(-DISPUTE_FEE);
    toast.success("Dispute filed for review", {
      description: dispute.reason.trim().slice(0, 90),
    });
    setDisputeOpen(false);
    setDispute({ reason: "", proof: "" });
  };

  const lead = m.outcomes[0]!;
  return (
    <>
    <div
      aria-hidden={!docked}
      style={{ top: navH }}
      className={cn(
        "sticky top-[57px] z-30 -mb-[45px] border-b border-border/40 bg-background/90 px-4 py-2 backdrop-blur transition-all duration-300",
        docked ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0",
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full">
          <Thumb m={m} size={28} />
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-medium">{m.question}</p>
        <span className="num hidden shrink-0 text-xs font-bold sm:inline">
          <span className={binary ? "text-up" : "text-foreground"}>
            {lead.label} {settled ? (lead.label === winner ? 100 : 0) : Math.round(lead.prob * 100)}%
          </span>
        </span>
        <span className="num shrink-0 text-xs font-bold sm:hidden">
          {settled ? (lead.label === winner ? 100 : 0) : Math.round(lead.prob * 100)}%
        </span>
        <a
          aria-label="Share on WhatsApp"
          title="Share on WhatsApp"
          tabIndex={docked ? 0 : -1}
          href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-3d grid h-8 w-8 shrink-0 place-items-center rounded-full bg-card [--bevel:color-mix(in_oklab,var(--border)_80%,black)]"
        >
          <WhatsAppIcon className="h-5 w-5" />
        </a>
        <button
          aria-label="Share market"
          title="Share market"
          tabIndex={docked ? 0 : -1}
          onClick={() => setShareOpen(true)}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-muted"
        >
          <Share2 className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>
    </div>
    <div ref={headRef} className="mx-auto grid max-w-7xl gap-6 px-3 pt-4 md:px-6 md:pt-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Markets
        </Link>
        {state !== "open" && <MarketClosed m={m} />}
        {state === "proposed" && m.proposed && (
          <ProposedBanner proposed={m.proposed} onDispute={() => setDisputeOpen(true)} />
        )}
        {settled && (
          <div className="rounded-xl border border-up/40 bg-up/10 p-3 text-sm">
            <p>
              <b>Final result: {winner}</b> · Market settled.
            </p>
            {myStake.length > 0 && (
              <div className="mt-2 space-y-1 border-t border-up/20 pt-2 text-xs">
                {myStake.map((p) =>
                  p.outcome === winner ? (
                    <p key={p.id} className="num text-up">
                      {p.outcome} · {fmtKES(p.stake)} @ {p.mult.toFixed(2)}x → pays{" "}
                      {fmtKES(p.stake * p.mult, 2)}
                    </p>
                  ) : (
                    <p key={p.id} className="num text-muted-foreground">
                      {p.outcome} · {fmtKES(p.stake)} → returns 0
                    </p>
                  ),
                )}
              </div>
            )}
          </div>
        )}
        {m.sport ? (
          <div>
             <div className="num flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {m.resolved || m.state === "settled" ? (
                <span className="font-bold text-emerald-600 dark:text-emerald-400">Resolved · {m.winningOutcome ?? "FT"} ⚖</span>
              ) : m.state === "proposed" || m.state === "disputed" ? (
                <span className="font-bold text-amber-500">Disputed ⚖</span>
              ) : m.state === "closed" || (Boolean(m.closesAt) && m.closesAt! <= Date.now()) ? (
                <span className="font-bold text-rose-500">Match Ended · Closed</span>
              ) : m.sport.liveMin !== undefined && state === "open" ? (
                <span className="font-bold text-up">● LIVE {m.sport.liveMin}&apos;</span>
              ) : (
                <Countdown closesAt={m.closesAt} label={m.endsLabel} />
              )}

              {m.volume >= 1000 && (
                <>
                  <span>·</span>
                  <span className="text-foreground/80">KES {fmtCompact(m.volume)} Vol</span>
                </>
              )}
              <span>·</span>

              <span>{m.sport.league}</span>
            </div>
         <h1 className="sr-only">{m.question}</h1>

            <div className="mt-4 flex items-start justify-center gap-4 md:gap-10">
              <div className="flex w-28 flex-col items-center gap-2 text-center">
                <span className="grid place-items-center">
                  <Crest name={m.sport.home} src={m.sport.homeCrest} size={64} />
                </span>
                <span className="text-sm font-semibold leading-tight">{m.sport.home}</span>
              </div>
              <span className="mt-8 rounded-full bg-secondary px-2.5 py-1 text-xs font-bold tracking-wide text-muted-foreground">
                VS
              </span>
              <div className="flex w-28 flex-col items-center gap-2 text-center">
                <span className="grid place-items-center">
                  <Crest name={m.sport.away} src={m.sport.awayCrest} size={64} />
                </span>
                <span className="text-sm font-semibold leading-tight">{m.sport.away}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <Thumb m={m} size={52} />
            <div className="min-w-0">
              <h1 className="text-xl font-semibold leading-tight md:text-2xl">{m.question}</h1>
                           <div className="num mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                {m.volume >= 1000 && (
                  <span className="text-foreground/80">KES {fmtCompact(m.volume)} Vol</span>
                )}
                <span>{m.category}</span>

                                {m.resolved || m.state === "settled" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    Resolved · {m.winningOutcome ?? "Settled"} ⚖
                  </span>
                ) : m.state === "proposed" || m.state === "disputed" ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    Disputed ⚖
                  </span>
                ) : m.state === "closed" || (Boolean(m.closesAt) && m.closesAt! <= Date.now()) ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    Closed
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    Ends <Countdown closesAt={m.closesAt} label={m.endsLabel} />
                    {m.closesAt && (
                      <span className="text-foreground/70 font-semibold">
                        ({new Date(m.closesAt).toLocaleTimeString("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false })} EAT)
                      </span>
                    )}
                  </span>
                )}
              </div>

            </div>
                </div>
           )}
            {m.eat && <EatTargetBar m={m} />}
      {m.versus && (() => {
        const vs = liveVersus ?? m.versus;
        const isGained = (vs.mode ?? "gained") === "gained";
        const leftVal = isGained
          ? Math.max(0, Number(vs.left.current ?? 0) - Number(vs.left.start ?? 0))
          : Number(vs.left.current ?? 0);
        const rightVal = isGained
          ? Math.max(0, Number(vs.right.current ?? 0) - Number(vs.right.start ?? 0))
          : Number(vs.right.current ?? 0);
        const maxVal = Math.max(leftVal, rightVal, 1);
        const leftBarPct = leftVal > 0 ? Math.max(6, Math.round((leftVal / maxVal) * 100)) : 0;
        const rightBarPct = rightVal > 0 ? Math.max(6, Math.round((rightVal / maxVal) * 100)) : 0;
        const total = leftVal + rightVal;
        const leftShare = total > 0 ? Math.round((leftVal / total) * 100) : 50;
        const rightShare = 100 - leftShare;
        const leftColor = vs.left.color || "#E11D48";
        const rightColor = vs.right.color || "#0891B2";
        const leftThumb = vs.left.thumbnail || m.outcomes[0]?.img;
        const rightThumb = vs.right.thumbnail || m.outcomes[1]?.img;
        const metricLabel = String(vs.metric ?? "views").toLowerCase();
        const leading = leftVal === rightVal ? -1 : leftVal > rightVal ? 0 : 1;
        const platformLogo =
          vs.platform === "youtube" ? (
            <svg className="size-4 shrink-0 fill-red-600" viewBox="0 0 24 24" aria-label="YouTube"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
          ) : vs.platform === "tiktok" ? (
            <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-label="TikTok"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.5 6.3 6.3 0 0 0 1.86-4.49V8.9a8.18 8.18 0 0 0 4.91 1.63V7.08a4.85 4.85 0 0 1-1-.39z"/></svg>
          ) : vs.platform === "x" ? (
            <svg className="size-3.5 shrink-0 fill-current" viewBox="0 0 24 24" aria-label="X"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
          ) : (
            <svg className="size-4 shrink-0 fill-pink-500" viewBox="0 0 24 24" aria-label="Instagram"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>
          );

        return (
          <div className="my-5 space-y-3.5 lowercase">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                {platformLogo}
                <span>{isGained ? `new ${metricLabel}` : metricLabel}</span>
              </span>
              <span>{m.endsLabel ? `ends ${m.endsLabel.toLowerCase()}` : "live"}</span>
            </div>

            <div className="space-y-3">
              {[
                { side: vs.left, thumb: leftThumb, val: leftVal, barPct: leftBarPct, share: leftShare, color: leftColor },
                { side: vs.right, thumb: rightThumb, val: rightVal, barPct: rightBarPct, share: rightShare, color: rightColor },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  {item.thumb ? (
                    <img
                      src={item.thumb}
                      alt={item.side.label}
                      className="size-11 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <span
                      className="size-11 shrink-0 rounded-full"
                      style={{ backgroundColor: item.color, opacity: 0.25 }}
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-semibold text-foreground">
                        {item.side.label.toLowerCase()}
                        {leading === i && (
                          <span className="ml-2 text-[11px] font-medium text-muted-foreground">leading</span>
                        )}
                      </span>
                      <span className="shrink-0 tabular font-bold" style={{ color: item.color }}>
                        {isGained ? `+${fmtCompact(item.val).toLowerCase()}` : fmtCompact(item.val).toLowerCase()}
                        <span className="ml-1 text-[11px] font-normal text-muted-foreground">({item.share}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${item.barPct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Borderless Cardless Crypto Benchmark Tracker */}

      {m.crypto && (() => {
        const live = useLiveCryptoPrice(m.crypto.sym, m.crypto.currentPrice);
        const cur: number = (live !== null && live !== undefined ? live : Number(m.crypto.currentPrice ?? 0)) || 0;
        const tgt = Number(m.crypto.target || 1);
        const unit = m.crypto.unit || "$";
        const pct = Math.min(100, Math.round((cur / tgt) * 100));
        const isReached = cur >= tgt;


        return (
          <div className="my-4 space-y-2 py-1">
                     <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <span className="grid size-4 place-items-center rounded-full bg-amber-500/15 text-[10px] font-bold text-amber-500">
                  {m.crypto.sym.slice(0, 1)}
                </span>
                {m.crypto.sym}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                <span className="size-1.5 rounded-full bg-white animate-pulse" />
                Live
              </span>
            </div>


            <div className="flex items-baseline justify-between tabular">
              <div className="flex items-baseline gap-2">
                <span className="num text-3xl font-black tracking-tight text-foreground">
                  <Odometer value={cur} format={(v) => `${unit}${Math.round(v).toLocaleString()}`} />
                </span>
                <span className="text-xs text-muted-foreground">current</span>
              </div>
              <div className="text-right">
                <span className="text-xs text-muted-foreground mr-1.5">target</span>
                <span className="num text-lg font-bold text-foreground">
                  {unit}{tgt.toLocaleString()}
                </span>
              </div>
            </div>

            {/* 3px minimalist progress track */}
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className={`h-full rounded-full transition-all duration-700 ${isReached ? "bg-emerald-500" : "bg-primary"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })()}

      {/* Borderless Cardless Social Metric Tracker */}
      {m.social && (() => {
        const cur = liveSocialMetric !== null ? liveSocialMetric : Number(m.social.current ?? 0);
        const tgt = Number(m.social.target || 1);
        const pct = Math.min(100, Math.round((cur / tgt) * 100));
        const isReached = cur >= tgt;

        return (
          <div className="my-4 space-y-2 py-1">
              <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                {m.social.platform === "youtube" && (
                  <svg className="size-4 fill-red-600" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                )}
                {m.social.platform === "tiktok" && (
                  <svg className="size-4 fill-current" viewBox="0 0 24 24"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.82 4.5 6.3 6.3 0 0 0 1.86-4.49V8.9a8.18 8.18 0 0 0 4.91 1.63V7.08a4.85 4.85 0 0 1-1-.39z"/></svg>
                )}
                {m.social.platform === "x" && (
                  <svg className="size-3.5 fill-current" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                )}
                {m.social.platform === "instagram" && (
                  <svg className="size-4 fill-pink-500" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/></svg>
                )}
                {socialSyncing && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
              </div>
              {socialRefreshPill ? (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-foreground">
                  {socialRefreshPill}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  <span className="size-1.5 rounded-full bg-white animate-pulse" />
                  Live
                </span>
              )}
            </div>


            <div className="flex items-baseline justify-between tabular">
              <div className="flex items-baseline gap-2">
                <span className="num text-3xl font-black tracking-tight text-foreground">
                  <Odometer value={cur} format={(v) => fmtCompact(Math.round(v))} />
                </span>
                <span className="text-xs text-muted-foreground">current {m.social.metric}</span>
              </div>
              <div className="text-right">
                <span className="text-xs text-muted-foreground mr-1.5">target</span>
                <span className="num text-lg font-bold text-foreground">
                  {fmtCompact(tgt)}
                </span>
              </div>
            </div>

            {/* 3px minimalist progress track */}
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className={`h-full rounded-full transition-all duration-700 ${isReached ? "bg-emerald-500" : "bg-primary"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })()}

                   {/* Borderless Cardless Weather Telemetry Tracker */}
      {m.weather && (() => {
        const w = m.weather;
        const isRain = w.metric === "rain";
        const cur: number = (liveWeatherVal !== null && liveWeatherVal !== undefined ? liveWeatherVal : Number(w.current ?? 0)) || 0;
        const tgt = Number(w.target || 1);
        const pct = Math.min(100, Math.round((cur / tgt) * 100));
        const isReached = cur >= tgt;

        return (
          <div className="my-4 space-y-2 py-1">
                      <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <CloudRain className="size-4 text-chart-4" />
              </span>
              {weatherUnavailable ? (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-foreground">
                  Refreshing in 1m
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  <span className="size-1.5 rounded-full bg-white animate-pulse" />
                  Live
                </span>
              )}
            </div>


            <div className="flex items-baseline justify-between tabular">
              <div className="flex items-baseline gap-2">
                <span className="num text-3xl font-black tracking-tight text-foreground">
                  <Odometer value={cur} format={(v) => `${v.toFixed(1)}${w.unit}`} />
                </span>
                <span className="text-xs text-muted-foreground">recorded {w.metric}</span>
              </div>
              <div className="text-right">
                <span className="text-xs text-muted-foreground mr-1.5">target to YES</span>
                <span className="num text-lg font-bold text-foreground">
                  {tgt.toFixed(1)}{w.unit}
                </span>
              </div>
            </div>


            {/* 3px minimalist progress track */}
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
              <div
                className={`h-full rounded-full transition-all duration-700 ${isReached ? "bg-emerald-500" : "bg-chart-4"}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })()}


      {/* Live Music Chart Duel Telemetry Bar */}
        {m.music && (() => {
        const curRank = m.music.currentRank ?? null;
        const tgtRank = m.music.targetRank || 20;
        const isHit = curRank !== null && curRank <= tgtRank;


        return (
          <div className="my-3 rounded-xl border border-border/80 bg-card p-3.5 shadow-xs">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-600 font-bold text-xs">
                  🎵
                </span>
                <span className="font-bold uppercase tracking-wider text-primary">
                  {m.music.platform.toUpperCase()} · {m.music.chart}
                </span>
                <span className="text-[11px] text-muted-foreground font-medium">
                  {m.music.artist}
                </span>
              </div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                {m.music.movement || "DAILY DROP"}
              </span>
            </div>

            <div className="mt-2 flex items-baseline justify-between tabular">
              <div>
                <span className="text-2xl font-black text-foreground">
                  {curRank ? `#${curRank}` : "Unranked"}
                </span>
                <span className="ml-1.5 text-xs text-muted-foreground">current position</span>
              </div>
              <div className="text-right">
                <span className="mr-1.5 text-xs text-muted-foreground">settlement target</span>
                <span className="text-base font-bold text-foreground">
                  #{tgtRank} or better
                </span>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between text-xs">
              <span className="font-medium text-muted-foreground">
                {isHit
                  ? `Holding #${curRank} (qualifies for YES payout)`
                  : curRank
                  ? `${curRank - tgtRank} spot(s) away from target`
                  : "Awaiting next chart update drop"}
              </span>
              <span className={`font-semibold ${isHit ? "text-emerald-500" : "text-primary"}`}>
                {isHit ? "✓ Target Met" : `Target: Top ${tgtRank}`}
              </span>
            </div>
          </div>
        );
      })()}

          {/* Interactive Live Data Feed / View Data Embed */}

      {m.embedUrl && (

        <div className="relative my-2.5">
          {!showEmbed ? (
            <button
              type="button"
              onClick={() => setShowEmbed(true)}
              className="group flex items-center gap-2 rounded-xl border border-border bg-card/70 px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm transition-all hover:border-primary/50 hover:bg-accent cursor-pointer"
            >
              <span className="flex size-6 items-center justify-center overflow-hidden rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                {m.embedIcon ? <img src={m.embedIcon} alt="" className="size-4 object-contain" /> : <BarChart3 className="size-3.5" />}
              </span>
              <span>{m.embedButtonText || "View Data"}</span>
              <span className="text-[10px] text-muted-foreground font-normal">
                ({m.embedTitle || "Interactive live feed"})
              </span>
            </button>
          ) : (
            <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-md transition-all animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-3.5 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  {m.embedIcon ? <img src={m.embedIcon} alt="" className="size-4 object-contain" /> : <BarChart3 className="size-3.5 text-primary" />}
                  <span>{m.embedTitle || "Market Live Data Feed"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEmbed(false)}
                  aria-label="Close data feed"
                  className="flex size-6 items-center justify-center rounded-full bg-destructive text-destructive-foreground shadow-sm transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                >
                  <X className="size-3.5 stroke-[3]" />
                </button>
              </div>
              <div className="relative h-[380px] w-full bg-background sm:h-[450px]">
                {m.embedUrl.trim().startsWith("<") || m.embedUrl.includes("<script") || m.embedUrl.includes("<div") || m.embedUrl.includes("<iframe") ? (
                  <iframe
                    srcDoc={`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;padding:8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:transparent;overflow:auto;color:#141416;}</style></head><body>${m.embedUrl}</body></html>`}
                    title={`${m.question} live data feed`}
                    className="h-full w-full border-0"
                    sandbox="allow-scripts allow-popups allow-forms"

                   loading="lazy"
                  />
                ) : (
                  <iframe
                    src={m.embedUrl}
                    title={`${m.question} live data feed`}
                    className="h-full w-full border-0"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                    loading="lazy"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}


      <section className="rounded-xl border bg-card p-4">

          <div className="mb-2 flex items-baseline gap-3">
            <span style={{ color }}>
              <Odometer
                value={settled ? (o.label === winner ? 100 : 0) : o.prob * 100}
                format={(v) => `${Math.round(v)}%`}
                className="text-3xl font-bold"
              />
            </span>
            <span className="text-sm text-muted-foreground">
              <span className="md:hidden">chance that </span>
              <span className="font-semibold text-foreground md:font-normal md:text-muted-foreground">{o.label}</span>
              <span className="md:hidden"> will win</span>
            </span>
            <button
              onClick={() => setChartOpen((v) => !v)}
              className="ml-auto rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground md:hidden"
              aria-expanded={chartOpen}
            >
              {chartOpen ? "Hide chart" : "View chart"}
            </button>
          </div>
          <div className="mb-1 h-2 overflow-hidden rounded-full bg-secondary md:hidden">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.round(o.prob * 100)}%`, background: color }} />
          </div>
          <div className={cn(!chartOpen && "hidden md:block")}>
          <StepChart
            data={data}
            color={color}
            height={280}
            liveProb={state === "open" ? o.prob : undefined}
            status={conn}
            onRetry={retryConn}
            lines={lines}
            mainLabel={o.label}
            mainImg={o.img}
            outcomes={m.outcomes.map((x) => ({ id: x.id, label: x.label }))}
            activeOutcome={view}
            onOutcome={(vid) => {
              setView(vid);
              if (vid !== "all") {
                setSel(vid);
                if (state === "open") openSlip(m.id, vid);
              }
            }}
          />
          </div>
          <Btn3D
            aria-label="Share market"
            title="Share market"
            className="mt-3 h-9 px-3 text-xs"
            onClick={() => setShareOpen(true)}
          >
            <Share2 className="h-4 w-4" />
            Share
          </Btn3D>
        </section>
                {m.eat && <EatRounds sym={m.eat.sym} />}

        <section className="overflow-hidden rounded-xl border bg-card">
          {m.outcomes.map((x, i) => (
            <div
              key={x.id}
              className={cn(
                "flex items-center gap-3 border-b px-4 py-3 last:border-0",
                settled && x.label === winner ? cn("settled-winner", `outcome-${outcomeTone(m, i, true)}`) : x.id === selected && "bg-primary/5",
              )}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2.5 font-medium">
                {settled && x.label === winner && <Gavel className="h-4 w-4 shrink-0" />}
                {x.img ? (
                  <img
                    src={x.img}
                    alt={x.label}
                    className="size-8 shrink-0 rounded-lg border border-border/40 object-cover bg-muted shadow-xs"
                  />
                ) : null}
                <span className="truncate">{x.label}</span>
              </span>

              <span className="num w-14 text-right text-lg font-bold">
                {settled ? (x.label === winner ? 100 : 0) : Math.round(x.prob * 100)}%
              </span>
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: binary ? (i === 0 ? "var(--up)" : "var(--down)") : colors[i % colors.length] }}
              />
              {state === "open" ? (
                <Btn3D
                  variant={binary ? (i === 0 ? "up" : "down") : "surface"}
                  onClick={() => pick(x.id)}
                  className={cn("num h-10 w-28 text-sm", !binary && "text-foreground")}
                  style={
                    binary
                      ? undefined
                      : {
                          background: `color-mix(in oklab, ${colors[i % colors.length]} ${x.id === selected ? 85 : 22}%, transparent)`,
                          ["--bevel" as string]: `color-mix(in oklab, ${colors[i % colors.length]} 60%, black)`,
                        }
                  }
                >
                  Buy {fmtOutcome(x.prob, "odds")}
                </Btn3D>
              ) : (
                <span className="w-16 shrink-0 text-right text-xs font-semibold">
                  {settled ? (x.label === winner ? "Winner" : "Settled") : "Closed"}
                </span>
              )}
            </div>
          ))}
        </section>


                {myStake.length > 0 && (
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-foreground">Your positions</p>
              <Link to="/portfolio" className="text-xs font-bold text-primary hover:underline">
                View in Portfolio →
              </Link>
            </div>

            <div className="flex items-center justify-between gap-1 rounded-lg bg-background/50 p-2 text-[11px]">
              <span className="font-bold text-emerald-500">✓ Order Placed</span>
              <span className="text-muted-foreground">→</span>
              <span className="font-semibold text-primary">Active in Pool</span>
              <span className="text-muted-foreground">→</span>
              <span className="text-muted-foreground">Payout upon Resolution</span>
            </div>

            {myStake.map((p) => (
              <div key={p.id} className="border-t border-border/40 pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="num text-muted-foreground">
                  <span className="font-bold text-foreground">{p.outcome}</span> · {fmtKES(p.stake)} @ {p.mult.toFixed(2)}x →{" "}
                  <span className="font-bold text-up">{fmtKES(p.stake * p.mult)}</span>
                  <span className="ml-2 text-[11px] block sm:inline">
                    resolves in {fmtResolveEta(positionResolveAt(p) - now)}
                  </span>
                </div>

                <Btn3D
                  variant="primary"
                  className="h-7 px-2.5 text-xs font-semibold self-start sm:self-center"
                  onClick={() => {
                    const outcome = m.outcomes.find((o) => o.label === p.outcome);
                    if (outcome) openSlip(m.id, outcome.id);
                  }}
                >
                  + Add to position
                </Btn3D>
              </div>
            ))}
          </div>
        )}

              {state === "open" && (
          <div className="mb-3 block lg:hidden">
            <button
              type="button"
              onClick={() => {
                if (!user) return openAuth();
                setResOutcome(m.outcomes[0]?.label ?? "");
                setResolutionModalOpen(true);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/25 hover:bg-blue-500/20 transition-all shadow-sm"
            >
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-blue-500 animate-pulse" />
                Outcome already happened?
              </span>
              <span className="underline font-bold">Request resolution →</span>
            </button>
          </div>
        )}

        <RulesNewsTabs

          rules={m.rules}
          oracle={m.oracle}
          news={[...adminNews, ...m.news]}
          status={m.state === "settled" ? "resolved" : m.state === "proposed" ? "disputed" : (m.state ?? "open")}
        />

               <section className="relative rounded-xl border bg-card p-4 pb-7">
          <ChartWatermark />
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquare className="h-4 w-4" /> Comments{" "}
            <span className="num text-muted-foreground">{comments.length}</span>
          </h3>
          <div className="mt-3 flex items-center gap-2">
            <input
              aria-label="Comment"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Share your take…"
              className="flex-1 rounded-lg border bg-muted px-3 py-2 text-sm outline-none focus:border-primary"
            />

            {/* GIF Picker Button & Search Popover */}
            <Popover open={gifOpen} onOpenChange={setGifOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Add GIF"
                  className="flex h-10 items-center gap-1 rounded-lg border border-border/80 bg-muted/60 px-2.5 text-xs font-bold hover:bg-secondary hover:text-primary transition-colors"
                >
                  <ImageIcon className="h-4 w-4 text-muted-foreground" />
                  <span>GIF</span>
                </button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-3 shadow-xl">
                <div className="flex flex-col gap-2">
                  <input
                    value={gifSearch}
                    onChange={(e) => setGifSearch(e.target.value)}
                    placeholder="Search GIFs (e.g. win, laugh, pepe, goat)..."
                    className="w-full rounded-md border bg-muted px-2.5 py-1.5 text-xs outline-none focus:border-primary"
                    autoFocus
                  />
                  <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1">
                    {[
                      { title: "Pepe Cheer", url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif" },
                      { title: "Mind Blown", url: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif" },
                      { title: "Drake Yes", url: "https://media.giphy.com/media/10Jpr9KSaXLchW/giphy.gif" },
                      { title: "Money Rain", url: "https://media.giphy.com/media/67ThD16oZBrkI/giphy.gif" },
                      { title: "Laughing", url: "https://media.giphy.com/media/I4Jmrcjnr8Zfq/giphy.gif" },
                      { title: "Popcorn", url: "https://media.giphy.com/media/gl0mkIZOW6Nwc/giphy.gif" },
                      { title: "Let's Go", url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif" },
                      { title: "Kenyan Vibe", url: "https://media.giphy.com/media/l41lI4bYmcsPJX9Go/giphy.gif" },
                    ]
                      .filter((g) => !gifSearch.trim() || g.title.toLowerCase().includes(gifSearch.toLowerCase()))
                      .map((g) => (
                        <button
                          key={g.url}
                          type="button"
                          onClick={() => {
                            setDraft((d) => (d ? `${d} [gif:${g.url}]` : `[gif:${g.url}]`));
                            setGifOpen(false);
                            setGifSearch("");
                          }}
                          className="group relative aspect-video overflow-hidden rounded-md border border-border/50 hover:border-primary transition-all cursor-pointer"
                        >
                          <img src={g.url} alt={g.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform" loading="lazy" />
                          <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1 py-0.5 text-[10px] text-white truncate text-center">
                            {g.title}
                          </span>
                        </button>
                      ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Btn3D
              variant="primary"
              className="h-10 px-4 text-sm"
              disabled={!draft.trim()}

              onClick={async () => {
                if (!user) return openAuth();
                const s = myStake[0];
                const text = draft.trim();
                setDraft("");
                const optim: Comment = {
                  id: crypto.randomUUID(),
                  user: user.handle,
                  text,
                  ago: "just now",
                  likes: 0,
                  ...(s ? { stake: { amount: s.stake, side: s.outcome } } : {}),
                };
                updateComments([optim, ...comments]);
                await insertMarketComment({
                  marketId: m.id,
                  userId: user.id,
                  userHandle: user.handle,
                  text,
                  ...(s ? { stake: { amount: s.stake, side: s.outcome } } : {}),
                });

              }}
            >
              Post
            </Btn3D>

          </div>
          <div className="mt-2 divide-y">
            {comments.map((c) => (
              <CommentItem key={c.id} c={c} marketId={m.id} onReply={(parentId, reply) => updateComments(appendReply(comments, parentId, reply))} />
            ))}
          </div>
        </section>

        <div className="lg:hidden">
          <RelatedMarkets m={m} />
        </div>
      </div>

      <Dialog open={disputeOpen} onOpenChange={setDisputeOpen}>
        <DialogContent className="max-w-md">
          <DialogTitle>File a dispute</DialogTitle>
          <DialogDescription>
            Challenge the proposed outcome within the 60-minute window. Filing fee{" "}
            {fmtKES(DISPUTE_FEE)}.
          </DialogDescription>
          <textarea
            aria-label="Dispute reason"
            value={dispute.reason}
            onChange={(e) => setDispute((d) => ({ ...d, reason: e.target.value }))}
            placeholder="Why is the proposed outcome wrong?"
            className="input-field min-h-20 text-sm"
          />
          <input
            aria-label="Proof link"
            value={dispute.proof}
            onChange={(e) => setDispute((d) => ({ ...d, proof: e.target.value }))}
            placeholder="Proof link (https://…)"
            className="input-field text-sm"
          />
          <Btn3D
            variant="primary"
            className="h-11"
            disabled={!dispute.reason.trim() || !/^https?:\/\//.test(dispute.proof)}
            onClick={submitDispute}
          >
            Submit dispute · KES {DISPUTE_FEE}
          </Btn3D>
        </DialogContent>
      </Dialog>
      <ResponsiveModal open={shareOpen} onOpenChange={setShareOpen} title="Share this market" description={m.question}>
          <div className="flex items-center gap-3">
            <Thumb m={m} size={52} />
            <div>
              <p className="num text-2xl font-bold text-up">
                {Math.round(o.prob * 100)}% · {o.label}
              </p>
              <p className="num text-sm">
                {o.label.toUpperCase()} pays {shareMult.toFixed(2)}x · KES 1,000 returns{" "}
                {fmtKES(1000 * shareMult, 2)}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                [
                  "WhatsApp",
                  whatsappAsset.url,
                  `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
                ],
                [
                  "X",
                  xAsset.url,
                  `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`,
                ],
                [
                  "Telegram",
                  telegramAsset.url,
                  `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`,
                ],
              ] as const
            ).map(([label, logo, href]) => (
              <Btn3D
                key={label}
                className="h-12 flex-col gap-0 px-1 text-[11px]"
                onClick={() => window.open(href, "_blank")}
              >
                <img src={logo} alt="" className="h-5 w-5 rounded-full object-cover" />
                {label}
              </Btn3D>
            ))}
            <Btn3D
              className="h-12 flex-col gap-0 px-1 text-[11px]"
              onClick={() => {
                navigator.clipboard?.writeText(`${shareText} ${shareUrl}`);
                toast("Caption copied — paste it on TikTok");
              }}
            >
              <img src={tiktokAsset.url} alt="" className="h-5 w-5 rounded-full object-cover" />
              TikTok
            </Btn3D>
          </div>
          <p className="num truncate text-xs text-muted-foreground">{shareUrl}</p>
          <Btn3D
            variant="primary"
            className="h-11"
            onClick={() => {
              navigator.clipboard?.writeText(`${shareText} ${shareUrl}`);
              toast("Market link copied");
            }}
          >
            Copy share link
          </Btn3D>
          <Btn3D
            className="h-11"
            onClick={async () => {
              try {
                const { renderSocialCard } = await import("@/lib/social-card");
                const blob = await renderSocialCard(m);
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `polka-${m.id}.png`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 5000);
                toast.success("Graphic saved — post it on WhatsApp Status or Stories");
              } catch {
                toast.error("Couldn't create the graphic on this device");
              }
            }}
          >
            Download share graphic
          </Btn3D>
      </ResponsiveModal>
      <aside className="hidden lg:block">
        <div className="sticky top-28 space-y-4">
                   <div className="rounded-xl border bg-card p-4">
            {state === "open" ? <TradePanel marketId={m.id} outcomeId={selected} /> : <MarketClosed m={m} />}
          </div>
          {state === "open" && (
            <div className="flex justify-center -mt-1 mb-2">
              <button
                type="button"
                onClick={() => {
                  if (!user) return openAuth();
                  setResOutcome(m.outcomes[0]?.label ?? "");
                  setResolutionModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-all"
              >
                <span>Outcome already happened? <strong>Request resolution</strong></span>
              </button>
            </div>
          )}
          <RelatedMarkets m={m} />

        </div>
      </aside>
    </div>
            <Dialog open={resolutionModalOpen} onOpenChange={setResolutionModalOpen}>
        <DialogContent className="max-w-md bg-card">
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-blue-500" />
            Request Market Resolution
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Has the event concluded? Submit verified proof so the admin can review and settle payouts.
          </DialogDescription>
          <div className="space-y-3 pt-2 text-xs">
            <div>
              <label className="font-semibold block mb-1">Which outcome won?</label>
              <div className="flex flex-wrap gap-1.5">
                {m.outcomes.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setResOutcome(o.label)}
                    className={`px-3 py-1.5 rounded-lg border font-medium transition-all ${
                      resOutcome === o.label
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-muted/50 hover:bg-muted text-foreground"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="font-semibold block mb-1">Proof / Source Link (URL)*</label>
              <input
                type="url"
                value={resProof}
                onChange={(e) => setResProof(e.target.value)}
                placeholder="https://citizen.digital/... or https://x.com/..."
                className="w-full rounded-lg border bg-muted px-3 py-2 text-xs outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="font-semibold block mb-1">Details / Notes (Optional)</label>
              <textarea
                rows={2}
                value={resNotes}
                onChange={(e) => setResNotes(e.target.value)}
                placeholder="Match ended 2-1 at 94th minute, confirmed on official account."
                className="w-full rounded-lg border bg-muted px-3 py-2 text-xs outline-none focus:border-primary resize-none"
              />
            </div>
            <Btn3D
              variant="primary"
              className="w-full h-9 text-xs font-semibold mt-2"
              disabled={resSubmitting || !resProof.trim() || !resOutcome}
              onClick={async () => {
                if (!user) return openAuth();
                setResSubmitting(true);
                try {
                const { error } = await (supabase as any).from("market_resolution_requests").insert({

                    market_id: m.id,
                    user_id: user.id,
                    user_handle: user.handle,
                    outcome: resOutcome,
                    proof_url: resProof.trim(),
                    notes: resNotes.trim() || null,
                  });
                  if (error) throw error;
                  toast.success("Resolution request submitted for admin review!");
                  setResolutionModalOpen(false);
                  setResProof("");
                  setResNotes("");
                } catch (err: any) {
                  toast.error(err.message || "Failed to submit request");
                } finally {
                  setResSubmitting(false);
                }
              }}
            >
              {resSubmitting ? "Submitting..." : "Submit to Admin Desk"}
            </Btn3D>
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
}

/** Polymarket-style related markets from the same category. */
function RelatedMarkets({ m }: { m: Market }) {
  useMarketsVersion();
  const isInactive = (x: Market) =>
    x.state === "settled" ||
    x.state === "resolved" ||
    x.state === "closed" ||
    (Boolean(x.closesAt) && x.closesAt! <= Date.now());
  const rel = markets
    .filter((x) => x.id !== m.id && x.category === m.category && !isInactive(x))
    .slice(0, 4);

  if (rel.length === 0) return null;
  return (
    <section className="rounded-xl border bg-card p-4">
      <h3 className="text-sm font-semibold">Related in {m.category}</h3>
      <div className="mt-2 divide-y">
        {rel.map((r) => {
          const top = [...r.outcomes].sort((a, b) => b.prob - a.prob)[0]!;
          return (
            <Link
              key={r.id}
              to="/market/$id"
              params={{ id: r.id }}
              className="flex items-center gap-3 py-2.5 hover:opacity-90"
            >
              <Thumb m={r} size={32} />
              <span className="line-clamp-2 min-w-0 flex-1 text-xs font-medium">{r.question}</span>
              <span className="shrink-0 text-right">
                <span className="num block text-sm font-bold text-up">
                  {Math.round(top.prob * 100)}%
                </span>
                <span className="block text-[10px] text-muted-foreground">{top.label}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

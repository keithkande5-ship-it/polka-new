
import { vaultPost, getVault } from "@/lib/trading-rules";
import { makeCompressedImageDataUrl } from "@/lib/image-data-url";
import { addMarketToPromoBanners } from "@/components/polka/PromoBanner";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  ShieldAlert,
  Download,
  Activity,
  Snowflake,
  ImagePlus,
  Menu,
  Landmark,
  LayoutDashboard,
  Users,
  Radio,
  ArrowLeft,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Btn3D } from "@/components/polka/ui";
import {
  IssuesWorkspace,
  TrafficWorkspace,
  UsersWorkspace,
} from "@/components/polka/AdminWorkspaces";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Checkbox } from "@/components/ui/checkbox";
import {
  CommandProvider,
  Treasury,
  MarketOperations,
  CashierOperations,
   BroadcastOperations,
  PromoManager,
  DerbyCarouselManager,
} from "@/components/polka/AdminCommandCenter";
import { useStore } from "@/lib/store";
import { setAdmin, useAdmin } from "@/lib/admin";
import { supabase } from "@/integrations/supabase/client";
import {
  addCategory,
  addMarket,
  editMarket,
  getMarket,
  fmtKES,
  markets,
  payout,
  useCategories,
  useMarketsVersion,
} from "@/lib/markets";
import { assets, useLivePrice, useRound } from "@/lib/crypto";
import {
  DEFAULT_MARKET_SEED,
  DEFAULT_RAKE,
  MAX_RAKE,
  WITHDRAWAL_APPROVAL_THRESHOLD,
  flashMultipliers,
  needsWithdrawalApproval,
  platformRake,
  seedSplit,
  setRake,
  useRake,
} from "@/lib/trading-rules";

export const Route = createFileRoute("/dude")({
  validateSearch: (search: Record<string, unknown>) => ({
    ops: String(search["ops"]) === "1" ? "1" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Admin workspace | Polka" },
      {
        name: "description",
        content:
          "Polka operator workspace for markets, settlement, cashier, risk and site settings.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin workspace | Polka" },
      { property: "og:description", content: "Polka operator workspace (preview)." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

const card = "rounded-lg border bg-card p-4";
const workspaces = [
  { id: "treasury", label: "Treasury & Float", icon: Landmark },
  { id: "markets", label: "Markets Desk", icon: LayoutDashboard },
  { id: "cashier", label: "Cashier & Payouts", icon: Download },
  { id: "traders", label: "Traders & Risk", icon: Users },
  { id: "comms", label: "Broadcast & Comms", icon: Radio },
];
function Admin() {
  const { openAuth } = useStore();
  const [active, setActive] = useState("treasury");
  const [drawer, setDrawer] = useState(false);
  const [role, setRole] = useState<"operator" | "finance" | "super_admin" | null>(null);
  const [accessChecked, setAccessChecked] = useState(false);

  useEffect(() => {
    let active = true;
    const checkAccess = async () => {
      setAccessChecked(false);
      setRole(null);
      try {
        const { data: authData, error: authError } = await supabase.auth.getUser();
        if (authError || !authData.user) {
          if (active) setAccessChecked(true);
          return;
        }
        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", authData.user.id);
        if (!active) return;
        if (error) {
          toast.error("Could not verify operator access. Please try again.");
        } else if (data?.length) {
          const roles = data.map((row) => row.role);
          setRole(roles.includes("super_admin") ? "super_admin" : roles.includes("finance") ? "finance" : "operator");
        }
        setAccessChecked(true);
      } catch {
        if (!active) return;
        toast.error("Could not verify operator access. Please try again.");
        setAccessChecked(true);
      }
    };
    void checkAccess();
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      if (active) window.setTimeout(() => { if (active) void checkAccess(); }, 0);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (!accessChecked)
    return <div className="mx-auto max-w-sm px-5 py-20 text-sm text-muted-foreground">Verifying operator access…</div>;
  if (!role)
    return (
      <div className="mx-auto max-w-sm px-5 py-20">
        <h1 className="text-2xl font-semibold">Operator access</h1>
        <p className="my-4 text-sm text-muted-foreground">
          A signed-in account with an assigned Polka staff role is required to access this workspace.
        </p>
        <Button onClick={() => openAuth()}>Sign in</Button>
      </div>
    );
  const nav = (
    <>
      <div className="mb-8 border-b border-sidebar-border pb-6">
        <img src="/logo-white.png" alt="Polka" className="h-12 w-28 object-contain" />
        <p className="mt-3 text-xs font-semibold uppercase text-sidebar-foreground">
          Admin command center
        </p>
        <p className="mt-3 text-[10px] text-up">
          ● {role.replace("_", " ").toUpperCase()}
        </p>
      </div>
      <nav aria-label="Admin workspaces" className="space-y-2">
        {workspaces.map((w) => (
          <Button
            key={w.id}
            variant="ghost"
            aria-current={active === w.id ? "page" : undefined}
            className={`h-12 w-full justify-start text-xs ${active === w.id ? "bg-sidebar-accent text-sidebar-foreground border-l-2 border-up" : "text-muted-foreground"}`}
            onClick={() => {
              setActive(w.id);
              setDrawer(false);
            }}
          >
            <w.icon />
            {w.label}
          </Button>
        ))}
      </nav>
            <div className="mt-8 space-y-3 border-t pt-5">
        <Button variant="ghost" asChild className="w-full justify-start text-xs">
          <Link to="/ops-notifications">
            <Radio />
            Push notifications
          </Link>
        </Button>
        <Button variant="ghost" asChild className="w-full justify-start text-xs">
          <Link to="/">
            <ArrowLeft />
            Public markets
          </Link>
        </Button>
      </div>

    </>
  );
  return (
    <CommandProvider>
      <div className="min-h-screen bg-background">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-y-auto border-r border-sidebar-border bg-sidebar p-5 font-mono md:block">
          {nav}
        </aside>
        <div className="min-w-0 md:ml-64">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur md:px-8">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open admin navigation"
              className="md:hidden"
              onClick={() => setDrawer(true)}
            >
              <Menu />
            </Button>
            <h1 className="text-lg font-semibold">
              {workspaces.find((w) => w.id === active)?.label}
            </h1>
            <span className="ml-auto font-mono text-[10px] text-muted-foreground">STAFF WORKSPACE</span>
          </header>
          <div className="mx-auto max-w-7xl px-4 py-6 md:px-8">
            <div className={active === "treasury" ? "" : "hidden"}>
              <Treasury />
              <div className="mt-8">
                <Overview />
              </div>
            </div>
            <div className={active === "markets" ? "space-y-8" : "hidden"}>
              <Studio />
              <MarketOperations />
            </div>
            <div className={active === "cashier" ? "space-y-8" : "hidden"}>
              <CashierOperations />
              <Cashier />
            </div>
            <div className={active === "traders" ? "space-y-8" : "hidden"}>
              <UsersWorkspace />
              <Risk />
              <IssuesWorkspace />
              <TrafficWorkspace />
            </div>
            <div className={active === "comms" ? "space-y-8" : "hidden"}>
              <BroadcastOperations />
              <PromoManager />
              <DerbyCarouselManager />
              <Site />
            </div>

          </div>
        </div>
        <Sheet open={drawer} onOpenChange={setDrawer}>
          <SheetContent side="left" className="w-64 overflow-y-auto bg-sidebar font-mono">
            <SheetTitle className="sr-only">Admin workspaces</SheetTitle>
            <SheetDescription className="sr-only">
              Choose one of five operator workspaces
            </SheetDescription>
            {nav}
          </SheetContent>
        </Sheet>
      </div>
    </CommandProvider>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className={card}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-xl font-bold ${tone ?? ""}`}>{value}</p>
    </div>
  );
}

function Overview() {
  useMarketsVersion();
  const { positions } = useStore();
  const { flags, resolutions } = useAdmin();
  const { status } = useLivePrice(
    assets[0] ?? { sym: "BTC", name: "Bitcoin", seed: 108000, decimals: 2, binance: "btcusdt" },
  );
  const { remaining } = useRound();
  const volume = markets.reduce((a, m) => a + m.volume, 0);
  const open = positions.filter((p) => p.status === "open").length;
  return (
    <div className="grid gap-3 md:grid-cols-4">
      <Stat label="Total traded volume" value={fmtKES(volume)} />
      <Stat label="Open positions (this session)" value={String(open)} />
      <Stat label="Flash round closes in" value={`${remaining}s`} />
      <Stat
        label="BTC price feed"
        value={status === "live" ? "Live" : status === "stale" ? "Reconnecting" : "Disconnected"}
        tone={status === "live" ? "text-up" : status === "stale" ? "text-chart-4" : "text-down"}
      />
      <Stat label="Listed markets" value={String(markets.length)} />
      <Stat
        label="In dispute window"
        value={String(Object.values(resolutions).filter((r) => !r.final).length)}
      />
      <Stat
        label="Open risk flags"
        value={String(flags.filter((f) => !f.frozen).length)}
        tone="text-down"
      />
      <Stat label="System" value="Preview mode" />
    </div>
  );
}

const MAX_OUTCOMES = 8;

function CrestUploader({
  label,
  value,
  onPick,
}: {
  label: string;
  value: string | null;
  onPick: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground hover:border-primary">
      {value ? (
        <img src={value} alt="" className="h-12 w-12 object-contain" />
      ) : (
        <ImagePlus className="h-5 w-5" />
      )}
      <span className="font-semibold text-foreground">{label}</span>
      <span>{value ? "Tap to replace" : "PNG · JPG · SVG, up to 2 MB"}</span>
      <input type="file" accept="image/*" className="hidden" onChange={onPick} />
    </label>
  );
}

function Studio() {
  useMarketsVersion();
  const [editing, setEditing] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [featured, setFeatured] = useState(false);
  const [rules, setRules] = useState("");
  const cats = useCategories().filter((c) => c !== "All");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState(cats[0] ?? "Politics");
  const [customCat, setCustomCat] = useState("");
  const [labels, setLabels] = useState(["Yes", "No"]);
  const [outImgs, setOutImgs] = useState<string[]>([]);
  const [probs, setProbs] = useState<number[]>([0.5, 0.5]);
  const [sportOn, setSportOn] = useState(false);
  const [league, setLeague] = useState("");
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [homeCrest, setHomeCrest] = useState<string | null>(null);
  const [awayCrest, setAwayCrest] = useState<string | null>(null);
  const [seed, setSeed] = useState(DEFAULT_MARKET_SEED);
  const [closes, setCloses] = useState("");
  const [source, setSource] = useState("");
   const [embedOn, setEmbedOn] = useState(false);
  const [embedUrl, setEmbedUrl] = useState("");
  const [embedTitle, setEmbedTitle] = useState("");
  const [embedButtonText, setEmbedButtonText] = useState("");
  const [embedIcon, setEmbedIcon] = useState("");
  const [socialOn, setSocialOn] = useState(false);
  const [socialPlatform, setSocialPlatform] = useState<"youtube" | "tiktok" | "x" | "instagram">("youtube");
  const [socialMetric, setSocialMetric] = useState<"subscribers" | "views" | "posts" | "followers" | "likes">("subscribers");
  const [socialTarget, setSocialTarget] = useState("");
   const [socialSourceUrl, setSocialSourceUrl] = useState("");
  const isCustom = cat === "__custom";
  const n = labels.length;
  const split = seedSplit(seed, n);

  // Restore draft on initial mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("polka_admin_market_draft");
      if (saved && !editing) {
        const d = JSON.parse(saved);
        if (d.q) setQ(d.q);
        if (d.cat) setCat(d.cat);
        if (d.rules) setRules(d.rules);
        if (d.source) setSource(d.source);
        if (d.closes) setCloses(d.closes);
        if (d.labels) setLabels(d.labels);
      }
    } catch { /* ignore */ }
  }, []);

  // Auto-save draft on changes when creating a new market
  useEffect(() => {
    if (editing) return;
    try {
      localStorage.setItem(
        "polka_admin_market_draft",
        JSON.stringify({ q, cat, rules, source, closes, labels })
      );
    } catch { /* ignore */ }
  }, [q, cat, rules, source, closes, labels, editing]);


  const readCrest = (set: (v: string | null) => void) => async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      set(await makeCompressedImageDataUrl(file, { maxDimension: 900, maxBytes: 90 * 1024 }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The image could not be prepared.");
    }
  };

  const readEmbedIcon = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      setEmbedIcon(await makeCompressedImageDataUrl(file, { maxDimension: 512, maxBytes: 80 * 1024 }));
      toast.success("Transparent source icon is ready.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The icon could not be prepared.");
    }
  };

     const addOutcome = () => {
    if (labels.length >= MAX_OUTCOMES) return;
    const nextLen = labels.length + 1;
    setLabels((ls) => [...ls, `Outcome ${nextLen}`]);
    setOutImgs((xs) => [...xs, ""]);
    setProbs((ps) => [...ps, Math.round((1 / nextLen) * 100) / 100]);
  };

  const removeOutcome = (idx: number) => {
    if (labels.length <= 2) return;
    setLabels((ls) => ls.filter((_, i) => i !== idx));
    setOutImgs((xs) => xs.filter((_, i) => i !== idx));
    setProbs((ps) => ps.filter((_, i) => i !== idx));
  };


  const readOutcomePhoto = (i: number) => async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const dataUrl = await makeCompressedImageDataUrl(file, { maxDimension: 400, maxBytes: 60 * 1024 });
      setOutImgs((xs) => {
        const next = [...xs];
        next[i] = dataUrl;
        return next;
      });
      toast.success(`Candidate picture ready for outcome ${i + 1}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Candidate picture could not be prepared.");
    }
  };

  const load = (id: string) => {
    setEditing(id);
    const m = getMarket(id);
    if (!m) {
      setQ("");
      setImage(null);
      setFeatured(false);
      setRules("");
      setSource("");
      setCloses("");
      setEmbedOn(false);
      setEmbedUrl("");
      setEmbedTitle("");
      setEmbedButtonText("");
      setEmbedIcon("");
      setSportOn(false);
      setSocialOn(false);
      return;
    }
    setQ(m.question);
    setCat(m.category);
    setLabels(m.outcomes.map((o) => o.label));
    setOutImgs(m.outcomes.map((o) => o.img ?? ""));
    setProbs(m.outcomes.map((o) => o.prob));
    setSeed(m.volume || DEFAULT_MARKET_SEED);
    setSource(m.oracle);
    setRules(m.rules);
    setImage(m.thumb.img ?? null);
    setFeatured(m.featured ?? !!m.hot);
    setEmbedOn(Boolean(m.embedUrl));
    setEmbedUrl(m.embedUrl ?? "");
    setEmbedTitle(m.embedTitle ?? "");
    setEmbedButtonText(m.embedButtonText ?? "");
    setEmbedIcon(m.embedIcon ?? "");
    setCloses(
      m.closesAt
        ? new Date(m.closesAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
        : "",
    );
    // Restore Sport telemetry
    if (m.sport) {
      setSportOn(true);
      setLeague(m.sport.league || "");
      setHome(m.sport.home || "");
      setAway(m.sport.away || "");
      setHomeCrest(m.sport.homeCrest ?? null);
      setAwayCrest(m.sport.awayCrest ?? null);
      setKickoff(m.sport.kickoff || "");
    } else {
      setSportOn(false);
    }
    // Restore Social telemetry
    if (m.social) {
      setSocialOn(true);
      setSocialPlatform((m.social.platform as any) || "youtube");
      setSocialMetric((m.social.metric as any) || "subscribers");
      setSocialTarget(String(m.social.target || ""));
      setSocialSourceUrl(m.social.sourceUrl || "");
    } else {
      setSocialOn(false);
    }
  };

  const create = () => {
    const chosen = (isCustom ? customCat : cat).trim();
    if (q.trim().length < 10) return toast.error("Write the full event question.");
    if (!chosen) return toast.error("Pick or type a category.");
    if (!closes) return toast.error("Set a resolution date.");
    if (!Number.isFinite(Date.parse(closes))) return toast.error("Choose a valid close date.");
    if (image && !/^(https?:\/\/|data:image\/)/.test(image))
      return toast.error("Choose an image file or an HTTP image URL.");
         if (editing) {
      const existing = markets.find((m) => m.id === editing);
      if (!existing) return toast.error("Market no longer exists.");
      addCategory(chosen);

      const updatedOutcomes = labels.map((l, i) => {
        const img = outImgs[i]?.trim();
        const p = probs[i] ?? Math.round((1 / labels.length) * 1000) / 1000;
        return {
          id: existing.outcomes[i]?.id ?? `o${i}`,
          label: l.trim() || `Outcome ${i + 1}`,
          prob: p,
          ...(img ? { img } : {}),
        };
      });

      editMarket(editing, {
        question: q.trim(),
        category: chosen,
        closesAt: Date.parse(closes),
        endsLabel: new Date(closes).toLocaleDateString("en-KE"),
        featured,
        outcomes: updatedOutcomes,
        embedUrl: embedOn && embedUrl.trim() ? embedUrl.trim() : undefined,
        embedTitle: embedOn && embedTitle.trim() ? embedTitle.trim() : undefined,
        embedButtonText: embedOn && embedButtonText.trim() ? embedButtonText.trim() : undefined,
        embedIcon: embedIcon || undefined,
        ...(rules.trim() ? { rules: rules.trim() } : {}),
        ...(source.trim() ? { oracle: source.trim() } : {}),
        thumb: { ...existing.thumb, img: image ?? undefined },
      });

      if (featured) {
        void addMarketToPromoBanners({
          id: existing.id,
          question: q.trim(),
          category: chosen,
          image,
          mark: existing.thumb.text,
        })
          .then((r) => {
            if (r.added) toast.success("Added to promo banners.");
          })
          .catch((e: Error) => toast.error("Promo banner not updated: " + e.message));
      }

              void supabase.from("markets").update({
          title: q.trim(),
          category: chosen,
          closes_at: closes ? new Date(closes).toISOString() : null,
          ends: closes ? new Date(closes).toLocaleDateString("en-KE") : existing.endsLabel,
          featured,
          embed_url: embedOn && embedUrl.trim() ? embedUrl.trim() : null,
          embed_title: embedOn && embedTitle.trim() ? embedTitle.trim() : null,
          embed_button_text: embedOn && embedButtonText.trim() ? embedButtonText.trim() : null,
          embed_icon: embedIcon || null,
          outcomes: updatedOutcomes,
          seed,
          traded: seed,
          ...(rules.trim() ? { rules: rules.trim() } : {}),
          ...(source.trim() ? { oracle: source.trim() } : {}),
          image: image ?? null,
          thumb: image
            ? { ...existing.thumb, img: image }
            : { text: existing.thumb.text, tone: existing.thumb.tone },
          // Preserve telemetry objects
          sport: sportOn
            ? { league, home, away, homeCrest, awayCrest, kickoff: kickoff.trim() || undefined }
            : (existing.sport ?? null),
          social: socialOn && socialTarget.trim()
            ? {
                platform: socialPlatform,
                metric: socialMetric,
                target: Number(socialTarget.trim()),
                sourceUrl: socialSourceUrl.trim() || undefined,
                current: existing.social?.current ?? 0,
              }
            : (existing.social ?? null),
          crypto: existing.crypto ?? null,
          weather: existing.weather ?? null,
                    weather: existing.weather ?? null,
          versus: existing.versus
            ? {
                ...existing.versus,
                left: {
                  ...existing.versus.left,
                  thumbnail: outImgs[0]?.trim() || existing.versus.left.thumbnail || "",
                },
                right: {
                  ...existing.versus.right,
                  thumbnail: outImgs[1]?.trim() || existing.versus.right.thumbnail || "",
                },
              }
            : null,
        }).eq("id", editing).then(({ error }) => {

        }).eq("id", editing).then(({ error }) => {

          if (error) toast.error("Database error updating market: " + error.message);
          else toast.success("Market updated live in database across all devices!");
        });

      return;
    }

    if (source.trim().length < 3) return toast.error("Add the verification source (URL or official body).");
    if (rules.trim().length < 20) return toast.error("Write the resolution rules (at least 20 characters).");
    if (sportOn && (!league.trim() || !home.trim() || !away.trim()))
      return toast.error("Fill in the league and both team names.");
      if (outImgs.some((u) => u && !/^(https?:\/\/|data:image\/)/.test(u)))
      return toast.error("Outcome photos must be valid image URLs or uploaded files.");
       // Record seed deduction in central vault ledger without blocking operator creation
    void supabase.rpc("vault_topup", {
      p_amount: -seed,
      p_note: `Seed · ${q.trim().slice(0, 40)}`,
    });
    vaultPost("seed", -seed, `Seed · ${q.trim().slice(0, 40)}`);
    try {
      localStorage.removeItem("polka_admin_market_draft");
    } catch { /* ignore */ }

    if (isCustom) addCategory(chosen);
    const id =
      q
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 48) +
      "-" +
      Date.now().toString(36);
    const sport = sportOn
      ? {
          league: league.trim(),
          home: home.trim(),
          away: away.trim(),
          ...(homeCrest?.trim() ? { homeCrest: homeCrest.trim() } : {}),
          ...(awayCrest?.trim() ? { awayCrest: awayCrest.trim() } : {}),
        }
      : undefined;
    const marketPayload = {
      id,
      title: q.trim(),
      category: chosen,
      image: image ?? null,
      thumb: {
        text: sportOn
          ? `${home.trim()[0] ?? "H"}${away.trim()[0] ?? "A"}`.toUpperCase()
          : q.trim().slice(0, 2).toUpperCase(),
        tone: "primary" as const,
        ...(image ? { img: image } : {}),
      },
      seed,
      traded: seed,
      closes_at: new Date(closes).toISOString(),
      featured,
      is_public: true,
      state: "open",
      resolved: false,
      ends: new Date(closes).toLocaleDateString("en-KE", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
          outcomes: labels.map((l, i) => {
        const img = outImgs[i]?.trim();
        const p = probs[i] ?? Math.round((1 / n) * 1000) / 1000;
        return {
          id: `o${i}`,
          label: l.trim() || `Outcome ${i + 1}`,
          prob: p,
          ...(img ? { img } : {}),
        };
      }),

      rules: rules.trim(),
      oracle: source.trim(),
           embed_url: embedOn && embedUrl.trim() ? embedUrl.trim() : null,
           embed_title: embedOn && embedTitle.trim() ? embedTitle.trim() : null,
           embed_button_text: embedOn && embedButtonText.trim() ? embedButtonText.trim() : null,
           embed_icon: embedIcon || null,
      ...(sport ? { sport } : {}),
      ...(socialOn && socialTarget.trim() && socialSourceUrl.trim()
        ? {
            social: {
              platform: socialPlatform,
              metric: socialMetric,
              target: Number(socialTarget),
              sourceUrl: socialSourceUrl.trim(),
              syncCount: 0,
            },
          }
        : {}),
    };

    void supabase
      .from("markets")
      .insert(marketPayload)
      .then(({ error }) => {
        if (error) {
          toast.error("Database error listing market: " + error.message);
          return;
        }
        addMarket({
          ...marketPayload,
          question: marketPayload.title,
          volume: seed,
          endsLabel: marketPayload.ends,
          closesAt: Date.parse(closes),
          state: "open" as const,
          news: [],
          comments: [],
        });
                if (featured) {
          void addMarketToPromoBanners({
            id,
            question: marketPayload.title,
            category: chosen,
            image,
            mark: marketPayload.thumb.text,
          })
            .then((r) => {
              if (r.added) toast.success("Added to promo banners.");
            })
            .catch((e: Error) => toast.error("Promo banner not updated: " + e.message));
        }

        toast.success("Market listed live on database across all devices!");
      });

       setQ("");
    setLabels(["Yes", "No"]);
    setSportOn(false);
    setLeague("");
    setHome("");
    setAway("");
    setSocialOn(false);
    setSocialTarget("");
    setEmbedOn(false);
    setEmbedUrl("");
    setEmbedTitle("");
    setEmbedButtonText("");
    setEmbedIcon("");
    setSocialSourceUrl("");
    return undefined;

     
  };

  return (
    <section className={`${card} mb-4`}>
      <h2 className="font-semibold">Market studio</h2>
      <select
        aria-label="Edit existing market"
        className="input-field mt-3"
        value={editing}
        onChange={(e) => load(e.target.value)}
      >
              <option value="">Create new market</option>
                     {markets
          .filter((m) => m.state !== "resolved" && m.state !== "settled")
          .map((m) => (

            <option key={m.id} value={m.id}>
              {m.question}
            </option>
          ))}

      </select>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <CrestUploader label="Thumbnail / banner" value={image} onPick={readCrest(setImage)} />
        <label className="text-xs text-muted-foreground">
          Image URL
          <Input
            aria-label="Market image URL"
            value={image?.startsWith("data:") ? "" : (image ?? "")}
            onChange={(e) => setImage(e.target.value || null)}
          />
        </label>
              <label className="flex items-center gap-3 text-sm">
          <Checkbox checked={featured} onCheckedChange={(v) => setFeatured(v === true)} />
          Feature in Spotlight Carousel
        </label>
               <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 md:col-span-2">
          <label className="flex items-center gap-3 text-sm font-medium">
            <Checkbox checked={embedOn} onCheckedChange={(v) => setEmbedOn(v === true)} />
            Attach Live Data / Embed Widget
          </label>
          {embedOn && (
            <div className="space-y-2 pt-1">
              <textarea
                placeholder="Embed URL or HTML widget snippet (e.g. Scoreaxis league table, TradingView, Twitter/X, or https://...)"
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-xs font-mono placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  placeholder="Button Label (Default: View Data)"
                  value={embedButtonText}
                  onChange={(e) => setEmbedButtonText(e.target.value)}
                  className="text-xs"
                />
                <Input
                  placeholder="Feed Header Title (Default: Market Live Data Feed)"
                  value={embedTitle}
                  onChange={(e) => setEmbedTitle(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
          )}
              </div>

        {(embedOn || socialOn) && (
          <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 md:col-span-2">
            <span className="text-sm font-medium">Custom transparent icon for the data feed and social source</span>
            <div className="flex flex-wrap items-center gap-3">
              {embedIcon ? (
                <img src={embedIcon} alt="Selected source icon" className="size-9 object-contain" />
              ) : (
                <span className="flex size-9 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">Icon</span>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
                aria-label="Upload transparent source icon"
                onChange={readEmbedIcon}
                className="max-w-full text-xs text-foreground file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-foreground"
              />
              {embedIcon && (
                <Button type="button" variant="outline" size="sm" onClick={() => setEmbedIcon("")}>Clear icon</Button>
              )}
              <span className="text-xs text-muted-foreground">PNG, WebP, or small SVG; transparent backgrounds are preserved.</span>
            </div>
          </div>
        )}

        {/* Social Media Live Oracle Tracker */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 md:col-span-2">
          <label className="flex items-center gap-3 text-sm font-medium">
            <Checkbox checked={socialOn} onCheckedChange={(v) => setSocialOn(v === true)} />
            Track Social Media Metric (YouTube, TikTok, X, Instagram)
          </label>
          {socialOn && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <select
                aria-label="Social platform"
                value={socialPlatform}
                onChange={(e) => setSocialPlatform(e.target.value as any)}
                className="input-field text-xs"
              >
                <option value="youtube">YouTube</option>
                <option value="tiktok">TikTok</option>
                <option value="x">X / Twitter</option>
                <option value="instagram">Instagram</option>
              </select>

              <select
                aria-label="Tracked metric"
                value={socialMetric}
                onChange={(e) => setSocialMetric(e.target.value as any)}
                className="input-field text-xs"
              >
                <option value="subscribers">Subscribers</option>
                <option value="followers">Followers</option>
                <option value="views">Views</option>
                <option value="likes">Likes</option>
                <option value="posts">Total Posts / Videos</option>
              </select>

              <Input
                placeholder="Target number (e.g. 100000)"
                type="number"
                value={socialTarget}
                onChange={(e) => setSocialTarget(e.target.value)}
                className="text-xs"
              />

              <Input
                placeholder="Account or video URL (e.g. https://youtube.com/@channel)"
                value={socialSourceUrl}
                onChange={(e) => setSocialSourceUrl(e.target.value)}
                className="text-xs"
              />
            </div>
          )}
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2">

        <Input
          placeholder="Event question"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="md:col-span-2"
        />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="h-10 rounded-md border bg-background px-3 text-sm"
        >
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
          <option value="__custom">Custom category…</option>
        </select>
        {isCustom ? (
          <Input
            placeholder="New category (added to the filter pills)"
            value={customCat}
            onChange={(e) => setCustomCat(e.target.value)}
          />
        ) : (
          <p className="self-center text-xs text-muted-foreground">
            New categories appear automatically on the market filter pills.
          </p>
        )}
        <div className="flex flex-wrap gap-2 md:col-span-2">
          <Btn3D
            variant={n === 2 ? "primary" : "surface"}
            onClick={() => setLabels(["Yes", "No"])}
            className="h-10 px-4"
          >
            2-way
          </Btn3D>
          <Btn3D
            variant={n === 3 ? "primary" : "surface"}
            onClick={() => setLabels(["Home", "Draw", "Away"])}
            className="h-10 px-4"
          >
            3-way (1X2)
          </Btn3D>
          <Btn3D
            variant={n > 3 ? "primary" : "surface"}
            onClick={addOutcome}
            disabled={n >= MAX_OUTCOMES}
            className="h-10 px-4"
          >
            + Add outcome
          </Btn3D>
          <span className="num self-center text-xs text-muted-foreground">
            {n} outcomes · equal 1/{n} opening probability
          </span>
        </div>
               {labels.map((l, i) => {
          const img = outImgs[i];
          return (
            <div key={i} className="flex flex-wrap items-center gap-2 p-2 rounded-lg border border-border/50 bg-muted/20 md:flex-nowrap">
              {/* Candidate Squircle Thumbnail Preview */}
              <div className="size-10 rounded-lg overflow-hidden border border-border shrink-0 bg-background flex items-center justify-center">
                {img ? (
                  <img src={img} alt={`Outcome ${i + 1}`} className="size-full object-cover" />
                ) : (
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">{i + 1}</span>
                )}
              </div>

              {/* Outcome Label Input */}
              <Input
                value={l}
                onChange={(e) => setLabels((ls) => ls.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={`Outcome ${i + 1} (e.g. Bien)`}
                className="flex-1 min-w-[120px]"
              />

              {/* Photo URL Input */}
              <Input
                aria-label={`Photo URL for outcome ${i + 1}`}
                value={img?.startsWith("data:") ? "Image uploaded ✓" : (img ?? "")}
                disabled={Boolean(img?.startsWith("data:"))}
                onChange={(e) => setOutImgs((xs) => { const c = [...xs]; c[i] = e.target.value; return c; })}
                placeholder="Photo URL or upload"
                className="flex-1 min-w-[130px] text-xs font-mono"
              />
                            {/* Custom Starting Implied Probability (%) */}
              <div className="flex items-center gap-1 shrink-0 bg-background px-2 py-1 rounded-md border border-input text-xs">
                <span className="text-muted-foreground font-semibold">Prob %</span>
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={Math.round((probs[i] ?? (1 / labels.length)) * 100)}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(99, Number(e.target.value) || 1));
                    setProbs((ps) => {
                      const next = [...ps];
                      next[i] = val / 100;
                      return next;
                    });
                  }}
                  className="w-12 bg-transparent text-right font-bold tabular outline-hidden"
                />
                <span className="text-[10px] text-muted-foreground font-mono">
                  ({(1 / (probs[i] ?? (1 / labels.length))).toFixed(2)}x)
                </span>
              </div>


              {/* File Upload Button */}
              <label className="cursor-pointer shrink-0 inline-flex items-center justify-center h-10 px-2.5 rounded-md border border-input bg-background hover:bg-muted text-xs font-medium transition-colors" title="Upload candidate picture">
                <ImagePlus className="size-4" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/avif"
                  aria-label={`Upload photo for outcome ${i + 1}`}
                  onChange={readOutcomePhoto(i)}
                  className="hidden"
                />
              </label>

              {/* Clear Image Button */}
              {img && (
                <button
                  type="button"
                  onClick={() => setOutImgs((xs) => { const c = [...xs]; c[i] = ""; return c; })}
                  className="text-xs text-muted-foreground hover:text-destructive shrink-0 px-1 font-medium"
                >
                  Clear
                </button>
              )}

              {/* Remove Outcome Button */}
              <Btn3D
                onClick={() => removeOutcome(i)}
                disabled={n <= 2}
                aria-label={`Remove outcome ${i + 1}`}
                className="h-10 w-10 shrink-0 px-0"
              >
                ×
             </Btn3D>
            </div>
          );
        })}

        <div className="rounded-xl border bg-card p-4 space-y-4 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-foreground flex items-center gap-2">
                <span>🤖</span> Gemini Autonomous Oracle Desk
              </h3>
              <p className="text-xs text-muted-foreground">
                Evaluates concluding markets, argues counter-arguments, and auto-settles or escalates.
              </p>
            </div>
            <button
                          onClick={async () => {
                toast.info("Triggering real-time feed sync & Gemini Oracle...");
                try {
                  const res = await fetch("/api/public/cron-sync");
                  const d = await res.json();
                  if (d.success) {
                    toast.success(`Synced ${d.results.socialSynced} feeds. Evaluated: ${d.results.evaluated} (${d.results.autoSettled} settled, ${d.results.escalated} escalated).`);
                    setTimeout(() => window.location.reload(), 800);
                  } else {
                    toast.error(d.error);
                  }
                } catch (e: any) {
                  toast.error(e.message);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold shadow hover:opacity-90"
            >
              ⚡ Trigger All Feeds & Oracle
            </button>
          </div>

          {/* AI Resolution History */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Recent AI Audit Trail
            </div>
            <div className="divide-y divide-border/40 max-h-56 overflow-y-auto rounded-lg border bg-background/50 p-2">
              {markets
                .filter((m) => m.proposed && (m.proposed as any).evaluated_at)

                .map((m) => {
                  const prop = m.proposed as any;
                  return (
                    <div key={m.id} className="py-2 text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold">
                        <span className="truncate max-w-[280px]">{m.question}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                            prop.status === "auto_settled"
                              ? "bg-emerald-500/10 text-emerald-500"
                              : "bg-amber-500/10 text-amber-500"
                          }`}
                        >
                          {prop.status} ({(prop.confidence * 100).toFixed(0)}%)
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground italic">
                        &ldquo;{prop.reasoning}&rdquo;
                      </p>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        <Btn3D
          variant={sportOn ? "primary" : "surface"}
          onClick={() => setSportOn(!sportOn)}
          className="h-10 md:col-span-2"
        >
          {sportOn ? "Sports fixture ✓" : "Sports fixture (team crests)"}
        </Btn3D>
        {sportOn && (
          <>
            <Input
              placeholder="League (e.g. FKF Premier League)"
              value={league}
              onChange={(e) => setLeague(e.target.value)}
            />
            <Input placeholder="Competition note (optional)" />
            <Input placeholder="Home team" value={home} onChange={(e) => setHome(e.target.value)} />
            <Input placeholder="Away team" value={away} onChange={(e) => setAway(e.target.value)} />
            <div className="grid grid-cols-2 gap-3 md:col-span-2">
              <CrestUploader
                label="Home crest"
                value={homeCrest}
                onPick={readCrest(setHomeCrest)}
              />
              <CrestUploader
                label="Away crest"
                value={awayCrest}
                onPick={readCrest(setAwayCrest)}
              />
            </div>
          </>
        )}
        <label className="text-xs text-muted-foreground">
          Seed liquidity (KES)
          <Input
            type="number"
            min={0}
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value) || 0)}
          />
          <span className="mt-1 block">{split.map((s) => fmtKES(s)).join(" · ")} per outcome</span>
        </label>
        <label className="text-xs text-muted-foreground">
          Resolution date
          <Input type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} />
        </label>
        <Input
          placeholder="Verification source (URL, gazette, or official body — e.g. IEBC Gazette Notice)"
          value={source}
          onChange={(e) => setSource(e.target.value)}
          className="md:col-span-2"
        />
        <Textarea
          placeholder="Resolution rules & criteria — what counts as YES/NO, edge cases, void conditions"
          value={rules}
          onChange={(e) => setRules(e.target.value)}
          className="min-h-28 md:col-span-2"
        />
      </div>
      <Btn3D variant="primary" onClick={create} className="mt-4 h-11 px-6">
        {editing ? "Save market changes" : "List market"}
      </Btn3D>
    </section>
  );
}

type Row = { date: string; ref: string; type: string; amount: number };
const sampleLedger: Row[] = [
  { date: "2026-10-01", ref: "QJK1A2B3C4", type: "C2B deposit", amount: 12_500 },
  { date: "2026-10-03", ref: "QJK5D6E7F8", type: "B2C withdrawal", amount: -4_200 },
  { date: "2026-10-07", ref: "QJL9G0H1I2", type: "C2B deposit", amount: 31_000 },
  { date: "2026-10-12", ref: "QJM3J4K5L6", type: "B2C withdrawal", amount: -15_000 },
  { date: "2026-10-18", ref: "QJN7M8N9O0", type: "C2B deposit", amount: 8_750 },
];

function TradingRulesCard() {
  const rake = useRake();
  const even = flashMultipliers(null, null);
  return (
    <section className={card}>
      <h2 className="font-semibold">Trading rules</h2>
      <p className="text-xs text-muted-foreground">
        Platform rake on Flash payouts. Changes reprice quotes, multipliers and projected payouts
        app-wide instantly. Default {Math.round(DEFAULT_RAKE * 100)}%, max{" "}
        {Math.round(MAX_RAKE * 100)}%.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="text-xs text-muted-foreground">
          Rake %
          <Input
            type="number"
            min={0}
            max={20}
            step={1}
            value={Math.round(rake * 100)}
            onChange={(e) => setRake((Number(e.target.value) || 0) / 100)}
            className="w-24"
          />
        </label>
        <div className="flex flex-wrap gap-1">
          {[0, 3, 5, 8, 10, 15].map((p) => (
            <Btn3D
              key={p}
              variant={Math.round(rake * 100) === p ? "primary" : "surface"}
              onClick={() => setRake(p / 100)}
              className="num h-9 px-2.5 text-xs"
            >
              {p}%
            </Btn3D>
          ))}
        </div>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Stat
          label="Even-probability multiplier"
          value={`${even.up.toFixed(2)}x / ${even.down.toFixed(2)}x`}
        />
        <Stat label="Rake on a KES 10,000 pool" value={fmtKES(platformRake(10_000))} />
        <Stat
          label="Projected KES 100 payout (even odds)"
          value={fmtKES(payout(100, even.up), 2)}
        />
      </div>
    </section>
  );
}

function Cashier() {
  const [liveTxs, setLiveTxs] = useState<any[]>([]);

  useEffect(() => {
    supabase
      .from("cashier_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (data) setLiveTxs(data);
      });
  }, []);

  const exportCsv = () => {
    const lines = [
      "created_at,reference,phone,type,amount,fee,net,status",
      ...liveTxs.map(
        (r) =>
          `"${r.created_at}","${r.reference || r.mpesa_receipt || ""}","${r.phone || ""}","${r.type}","${r.amount}","${r.fee || 0}","${r.net || r.amount}","${r.status}"`,
      ),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `polka-cashier-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <TradingRulesCard />
      <section className={card}>
        <div className="flex items-center">
          <div>
            <h2 className="font-semibold">Live M-Pesa & PalPluss Cashier Ledger</h2>
            <p className="text-xs text-muted-foreground">All completed, pending, and processing transactions recorded in Supabase.</p>
          </div>
          <Btn3D onClick={exportCsv} className="ml-auto h-9 px-3">
            <Download className="mr-1 h-4 w-4" />
            Export CSV
          </Btn3D>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead className="text-muted-foreground border-b">
              <tr>
                <th className="py-2">Date</th>
                <th>Reference</th>
                <th>Phone</th>
                <th>Type</th>
                <th>Status</th>
                <th className="text-right">Amount (KES)</th>
              </tr>
            </thead>
            <tbody>
              {liveTxs.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-4 text-center text-muted-foreground">
                    No transactions recorded in database yet.
                  </td>
                </tr>
              )}
              {liveTxs.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="py-2">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="font-mono">{r.reference || r.mpesa_receipt || r.id.slice(0, 8)}</td>
                  <td>{r.phone || "N/A"}</td>
                  <td className="capitalize">{r.type}</td>
                  <td>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      r.status === "completed" ? "bg-up/20 text-up" : r.status === "failed" ? "bg-destructive/20 text-destructive" : "bg-chart-4/20 text-chart-4"
                    }`}>
                      {r.status}
                    </span>
                  </td>
                  <td className={`text-right font-mono font-medium ${r.type === "deposit" ? "text-up" : "text-down"}`}>
                    {r.type === "deposit" ? "+" : "-"}{fmtKES(Number(r.amount))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}


function Risk() {
  const { flags } = useAdmin();
  return (
    <section className={card}>
      <h2 className="flex items-center gap-2 font-semibold">
        <ShieldAlert className="h-4 w-4 text-down" /> Risk &amp; bot radar
      </h2>
      <p className="text-xs text-muted-foreground">Sample flags for preview.</p>
      <div className="mt-3 divide-y">
        {flags.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <Activity className="h-4 w-4 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {f.user}{" "}
                <span className="text-xs font-normal text-muted-foreground">· {f.kind}</span>
              </p>
              <p className="text-xs text-muted-foreground">{f.detail}</p>
            </div>
            <Btn3D
              className="h-9 px-3"
              variant={f.frozen ? "surface" : "primary"}
              onClick={() =>
                setAdmin((s) => ({
                  flags: s.flags.map((x) => (x.id === f.id ? { ...x, frozen: !x.frozen } : x)),
                }))
              }
            >
              <Snowflake className="mr-1 h-4 w-4" />
              {f.frozen ? "Unfreeze" : "Freeze account"}
            </Btn3D>
          </div>
        ))}
      </div>
    </section>
  );
}

function Site() {
  useMarketsVersion();
  const { links, notice, news } = useAdmin();
  const [draft, setDraft] = useState(links);
  const [nmid, setNmid] = useState(markets[0]?.id ?? "");
  const [n, setN] = useState({ source: "", title: "", url: "" });
   const linkFields = useMemo(
    () =>
      [
        ["whatsapp", "WhatsApp Community invite URL"],
        ["channel", "WhatsApp Channel URL"],
        ["reddit", "Reddit Community URL"],
        ["instagram", "Instagram Profile URL"],
        ["x", "X (Twitter) handle URL"],
        ["support", "Support desk URL"],
      ] as const,
    [],
  );

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className={card}>
        <h2 className="font-semibold">Community links</h2>
        <div className="mt-3 space-y-2">
          {linkFields.map(([k, label]) => (
            <Input
              key={k}
              placeholder={`${label} (https://…)`}
              value={draft[k]}
              onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
            />
          ))}
        </div>
        <Btn3D
          variant="primary"
          className="mt-3 h-10 px-5"
          onClick={() => {
            if (Object.values(draft).some((v) => v && !/^https?:\/\//.test(v)))
              return toast.error("Links must start with https://");
                        setAdmin({ links: draft });
            void supabase.from("site_settings").upsert({
              key: "site_links",
              value: draft,
              is_public: true,
              updated_at: new Date().toISOString(),
            }).then(({ error }) => {
              if (error) toast.error("Database save failed: " + error.message);
              else toast.success("Community links saved live for all devices!");
            });

            return undefined;
          }}
        >
          Save links
        </Btn3D>
        <h2 className="mt-6 font-semibold">Site notice</h2>
        <Textarea
          className="mt-2"
          placeholder="Banner notice shown above the footer disclaimer"
          value={notice}
          onChange={(e) => setAdmin({ notice: e.target.value })}
        />
      </section>
      <section className={card}>
        <h2 className="font-semibold">Verified news</h2>
        <select
          value={nmid}
          onChange={(e) => setNmid(e.target.value)}
          className="mt-3 h-10 w-full rounded-md border bg-background px-3 text-sm"
        >
          {markets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.question}
            </option>
          ))}
        </select>
        <div className="mt-2 space-y-2">
          <Input
            placeholder="Source (e.g. Nation)"
            value={n.source}
            onChange={(e) => setN({ ...n, source: e.target.value })}
          />
          <Input
            placeholder="Headline"
            value={n.title}
            onChange={(e) => setN({ ...n, title: e.target.value })}
          />
          <Input
            placeholder="Article link (https://…)"
            value={n.url}
            onChange={(e) => setN({ ...n, url: e.target.value })}
          />
        </div>
                <Btn3D
          variant="primary"
          className="mt-3 h-10 px-5"
          onClick={async () => {
            if (!n.source || !n.title || !/^https?:\/\//.test(n.url))
              return toast.error("Fill source, headline and a https link.");
            
            const targetM = markets.find((x) => x.id === nmid);
            const currentNews = Array.isArray(targetM?.news) ? targetM.news : [];
            const newEntry = { source: n.source, title: n.title, url: n.url, ago: "now" };
            const updated = [newEntry, ...currentNews];

            setAdmin((s) => ({ news: [{ ...n, ago: "now", marketId: nmid }, ...s.news] }));
            if (targetM) targetM.news = updated;

            const { error } = await supabase
              .from("markets")
              .update({ news: updated })
              .eq("id", nmid);

            if (error) {
              toast.error("Database save failed: " + error.message);
            } else {
              toast.success("Verified news saved live to Supabase!");
              setN({ source: "", title: "", url: "" });
            }
            return undefined;
          }}
        >
          Publish
        </Btn3D>

        <div className="mt-3 space-y-1 text-xs">
          {news.map((x, i) => (
            <p key={i}>
              <Link to="/market/$id" params={{ id: x.marketId }} className="underline">
                {x.title}
              </Link>{" "}
              · {x.source}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}

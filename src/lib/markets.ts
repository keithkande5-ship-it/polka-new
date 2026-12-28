import { useEffect, useState, useSyncExternalStore } from "react";

export type Outcome = { id: string; label: string; prob: number; img?: string | undefined };
export type StakeTag = { amount: number; side: string };
export type Proposed = { outcome: string; at: number; evidenceUrl?: string | undefined };
export type MarketState = "open" | "closed" | "proposed" | "settled" | "resolved" | "disputed";
export type LifecyclePatch = {
  state?: MarketState | undefined;
  proposed?: Proposed | null;
  finalOutcome?: string | null;
};
export type Comment = {
  id: string;
  user: string;
  stake?: StakeTag | undefined;
  text: string;
  ago: string;
  likes: number;
  replies?: Comment[];
};
export type News = { source: string; title: string; ago: string; url: string };
export type Market = {
  id: string;
  question: string;
  category: string;
  thumb: { text: string; tone: "primary" | "up" | "down" | "chart-4" | "chart-5"; img?: string | undefined };
  volume: number;
  endsLabel: string;
  outcomes: Outcome[];
  rules: string;
  oracle: string;
  news: News[];
  comments: Comment[];
  hot?: { change: number };
   closesAt?: number;
  createdAt?: number;
  updatedAt?: number;
  featured?: boolean;
  /** Lifecycle: undefined behaves as "open". */
  state?: MarketState | undefined;
  proposed?: Proposed | undefined;
  finalOutcome?: string | undefined;
  /** Zero-trade / brand-new markets chart a flat opening line, not synthetic swings. */
  flat?: boolean | undefined;
  /** Daily crypto target-price round (East Africa Time). */
  eat?: {
    sym: string;
    target: number;
    round?: number;
    currentPrice?: number;
    targetPrice?: number;
  } | undefined;
  sport?: {
    league: string;
    home: string;
    away: string;
       kickoff?: string;
    liveMin?: number;
    homeCrest?: string | undefined;
    awayCrest?: string | undefined;
  };
        embedUrl?: string | undefined;
  embedTitle?: string | undefined;
  embedButtonText?: string | undefined;
  embedIcon?: string | undefined;
  social?: {
    platform: "youtube" | "tiktok" | "x" | "instagram";
    metric: "subscribers" | "views" | "posts" | "followers" | "likes";
    target: number;
    current?: number;
    sourceUrl: string;
    syncCount?: number;
    lastFetchedAt?: string;
    syncLockUntil?: string;
     syncRetryAfter?: string;
  } | undefined;
   weather?: {
    city: string;
    metric: "rain" | "temperature" | "wind";
    target: number;
    current?: number;
    unit: string;
  } | undefined;
  crypto?: {
    sym: string;
    target: number;
    currentPrice?: number;
    unit?: string;
  } | undefined;

  music?: {
    platform: "spotify" | "youtube";
    chart: string;
    artist: string;
    targetRank: number;
    currentRank?: number;
    movement?: string;
  } | undefined;
  versus?: {
    platform: "youtube" | "tiktok" | "x" | "instagram";
    metric: "views" | "likes" | "subscribers" | "followers";
    mode?: "total" | "gained";
    left: {
      label: string;
      sourceUrl?: string;
      thumbnail?: string;
      start?: number;
      current?: number;
      color?: string;
    };
    right: {
      label: string;
      sourceUrl?: string;
      thumbnail?: string;
      start?: number;
      current?: number;
      color?: string;
    };
    lastFetchedAt?: string;
    syncCount?: number;
  } | undefined;

  views?: number | undefined;
};




/**
 * Decimal multiplier using the 5% TOTAL-volume cut.
 * When `pool` is provided, automatically shrinks/waives the cut on thin pools
 * so winners never drop below 1.00x (their original stake).
 */
export function toMultiplier(
  prob: number,
  rakePct = 0.05,
  pool?: number,
  stake = 100,
): number {
  const p = Math.min(0.99, Math.max(0.01, Number.isFinite(prob) ? prob : 0.5));
  if (typeof pool === "number" && Number.isFinite(pool) && pool >= 0) {
    const safeStake = Math.max(1, stake);
    const totalPool = pool + safeStake;
    const winPool = pool * p + safeStake;
    const losePool = pool * (1 - p);
    const actualRake = Math.min(totalPool * rakePct, losePool);
    const pay = Math.max(safeStake, (safeStake / winPool) * (totalPool - actualRake));
    return Math.max(1.0, Math.round((pay / safeStake) * 100) / 100);
  }
  const net = (1 - rakePct) / p;
  return Math.max(1.0, Math.round(net * 100) / 100);
}



export function payout(stake: number, multiplier: number): number {
  return Math.round(stake * multiplier * 100) / 100;
}

export function fmtKES(n: number, decimals = 0) {
  return `KES ${n.toLocaleString("en-KE", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/** Axis label in real shillings: "KSh 450", "KSh 1,200", "−KSh 300". */
export function fmtAxisKES(n: number) {
  const v = Math.round(n);
  return `${v < 0 ? "−" : ""}KSh ${Math.abs(v).toLocaleString("en-KE")}`;
}

/** Rounds a value range out to the nearest "nice" step (50, 100, 250, 500, 1k…). */
export function niceDomain(values: number[]): [number, number] {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const span = hi - lo || 100;
  const raw = span / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return [Math.floor(lo / step) * step || (lo < 0 ? -step : 0), Math.ceil(hi / step) * step || step];
}

export function fmtCompact(n: number) {
  if (n >= 1_000_000)
    return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return `${n}`;
}

export function fmtOutcome(prob: number, mode: "prob" | "odds", pool?: number, stake?: number) {
  return mode === "prob"
    ? `${Math.round(prob * 100)}%`
    : `${toMultiplier(prob, undefined, pool, stake).toFixed(2)}x`;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Point = { t: number; p: number };

/** Deterministic stepped random walk spanning the market's real start to end time. */
export function genHistory(
  seed: number,
  end: number,
  points = 120,
  startTime?: number,
  endTime?: number,
): Point[] {
  const r = rng(seed);
  const endMs = endTime ?? Date.now();
  const startMs =
    startTime !== undefined && startTime < endMs
      ? startTime
      : endMs - 7 * 86_400_000;
  const span = Math.max(3600_000, endMs - startMs);
  const count = Math.max(2, points);
  const step = span / (count - 1);
  const out: Point[] = [];
  let p = end;
  for (let i = 0; i < count; i++) {
    out.push({ t: Math.round(endMs - i * step), p: Math.round(p * 1000) / 1000 });
    if (r() < 0.35) p += (r() - 0.5) * 0.05;
    p = Math.min(0.97, Math.max(0.03, p));
  }
  return out.reverse();
}


/**
 * Binary reflection: P(No) = 1 − P(Yes) at every identical timestamp, so the
 * two curves of a Yes/No market always mirror each other exactly.
 */
export function mirrorHistory(history: Point[]): Point[] {
  return history.map(({ t, p }) => ({ t, p: Math.round((1 - p) * 1000) / 1000 }));
}

export function hashId(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

const yesNo = (y: number): Outcome[] => [
  { id: "yes", label: "Yes", prob: y },
  { id: "no", label: "No", prob: Math.round((1 - y) * 100) / 100 },
];

const commonComments = (side1: string, side2: string): Comment[] => [
  {
    id: "c1",
    user: "wanjiku_trades",
    stake: { amount: 10000, side: side1 },
    text: "Inflation prints have been soft three months running. The data is pointing one way only.",
    ago: "2h",
    likes: 42,
    replies: [
      {
        id: "c1r1",
        user: "otieno.k",
        stake: { amount: 2500, side: side2 },
        text: "Shilling pressure from the Eurobond repayment says otherwise. Don't sleep on it.",
        ago: "1h",
        likes: 18,
        replies: [
          {
            id: "c1r1r1",
            user: "wanjiku_trades",
            stake: { amount: 10000, side: side1 },
            text: "Reserves are at 4.8 months of import cover. Plenty of buffer.",
            ago: "48m",
            likes: 9,
          },
        ],
      },
    ],
  },
  {
    id: "c2",
    user: "mkenya_halisi",
    stake: { amount: 500, side: side2 },
    text: "Small position as a hedge. Implied probabilities look too stretched for me.",
    ago: "5h",
    likes: 7,
  },
  {
    id: "c3",
    user: "nairobi_quant",
    text: "Volume spiked 3x after the morning headline. Watching closely.",
    ago: "6h",
    likes: 3,
  },
];

const econNews: News[] = [
  {
    source: "Business Daily",
    title: "CBK signals room for further easing as inflation holds at 4.1%",
    ago: "3h",
    url: "https://www.businessdailyafrica.com",
  },
  {
    source: "Nation",
    title: "Treasury bill yields fall for fourth straight week",
    ago: "1d",
    url: "https://nation.africa",
  },
  {
    source: "The Standard",
    title: "Banks under pressure to pass on lower rates to borrowers",
    ago: "2d",
    url: "https://www.standardmedia.co.ke",
  },
];
const sportsNews: News[] = [
  {
    source: "Nation Sport",
    title: "Coach names strong squad with three foreign-based returnees",
    ago: "4h",
    url: "https://nation.africa/kenya/sports",
  },
  {
    source: "The Star",
    title: "Kasarani pitch passed fit after weekend inspection",
    ago: "1d",
    url: "https://www.the-star.co.ke",
  },
];
const politicsNews: News[] = [
  {
    source: "Nation",
    title: "New opinion poll shows tightening race ahead of 2027",
    ago: "6h",
    url: "https://nation.africa",
  },
  {
    source: "Citizen Digital",
    title: "Opposition coalition talks enter final stretch",
    ago: "1d",
    url: "https://www.citizen.digital",
  },
];

/** Event markets come only from the database (see loadMarketsFromDb). Starts empty. */
export const markets: Market[] = [];

// ---- Live odds engine: trades shift probabilities and volume app-wide ----
type Override = { probs: Record<string, number>; volDelta: number; lc?: LifecyclePatch };
const overrides: Record<string, Override> = {};
let version = 0;
const listeners = new Set<() => void>();
const cache = new Map<string, { v: number; m: Market }>();

function merged(id: string): Market | undefined {
  const base = markets.find((m) => m.id === id);
  if (!base) return undefined;
  const hit = cache.get(id);
  if (hit && hit.v === version) return hit.m;
  const ov = overrides[id];
  let m: Market = ov
    ? {
        ...base,
        volume: base.volume + ov.volDelta,
        outcomes: base.outcomes.map((o) => ({ ...o, prob: ov.probs[o.id] ?? o.prob })),
      }
    : { ...base };
  if (ov?.lc) {
    if (ov.lc.state) m.state = ov.lc.state;
    m.proposed = ov.lc.proposed ?? undefined;
    m.finalOutcome = ov.lc.finalOutcome ?? undefined;
  }
  cache.set(id, { v: version, m });
  return m;
}

export function getMarket(id: string) {
  return merged(id);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Reactive market read — re-renders when any trade shifts the odds. */
export function useMarket(id: string) {
  return useSyncExternalStore(
    subscribe,
    () => merged(id),
    () => merged(id),
  );
}

/** Re-render trigger for components that aggregate many markets. */
export function useMarketsVersion() {
  return useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );
}

/** Move implied probability toward the bought outcome and add stake to volume. */
export function applyTradeShift(marketId: string, outcomeLabel: string, stake: number) {
  const base = markets.find((m) => m.id === marketId);
  const target = base?.outcomes.find((o) => o.label === outcomeLabel);
  if (!base || !target) return;
  const ov = (overrides[marketId] ??= { probs: {}, volDelta: 0 });
  const cur = (oid: string) => ov.probs[oid] ?? base.outcomes.find((o) => o.id === oid)!.prob;
  const oldP = cur(target.id);
  const w = Math.min(0.12, stake / (base.volume + ov.volDelta + stake));
  const newP = Math.min(0.97, Math.max(0.03, oldP + (1 - oldP) * w));
  const scale = oldP < 1 ? (1 - newP) / (1 - oldP) : 1;
  for (const o of base.outcomes) {
    ov.probs[o.id] = Math.round((o.id === target.id ? newP : cur(o.id) * scale) * 1000) / 1000;
  }
  ov.volDelta += stake;
  version++;
  listeners.forEach((l) => l());
}

/** Preview-only: add an admin-created market to the in-memory list. */
export function addMarket(m: Market) {
  if (markets.some((x) => x.id === m.id)) return false;
  markets.unshift({ ...m, flat: true });
  version++;
  listeners.forEach((l) => l());
  return true;
}

/** Session-only studio edits; keep the same market identity and trade overrides. */
export function editMarket(id: string, patch: Partial<Market>) {

  const market = markets.find((m) => m.id === id);
  if (!market) return false;
  Object.assign(market, patch);
  version++;
  listeners.forEach((l) => l());
  return true;
}

/** Admin lifecycle change (mark outcome / finalize / reopen) applied to the public page. */
export function setMarketLifecycle(id: string, patch: LifecyclePatch) {
  if (!markets.some((m) => m.id === id)) return;
  const ov = (overrides[id] ??= { probs: {}, volDelta: 0 });
  ov.lc = { ...ov.lc, ...patch };
  version++;
  listeners.forEach((l) => l());
}

/** Flat opening series for zero-trade or brand-new markets — no synthetic swings. */
export function flatHistory(
  prob: number,
  points = 48,
  startTime?: number,
  endTime?: number,
): Point[] {
  const endMs = endTime ?? Date.now();
  const startMs =
    startTime !== undefined && startTime < endMs
      ? startTime
      : endMs - (points - 1) * 3600_000;
  const count = Math.max(2, points);
  const step = Math.max(1000, (endMs - startMs) / (count - 1));
  const p = Math.round(Math.min(1, Math.max(0, prob)) * 1000) / 1000;
  return Array.from({ length: count }, (_, i) => ({
    t: Math.round(startMs + i * step),
    p,
  }));
}


export function sortedOutcomes(m: Market) {
  return m.outcomes;
}

export const categories = ["All", "Politics", "Sports", "Economy", "Crypto", "Weather"] as const;

/** Ticking clock (ms interval) for countdown UIs. */
export function useNowTick(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(i);
  }, [ms]);
  return now;
}

/**
 * Preview resolution epoch for a position: Flash rounds resolve on the minute;
 * event markets carry a deterministic ETA derived from the market id.
 */
export function positionResolveAt(p: { marketId: string; round?: number }): number {
  if (p.marketId === "flash" && p.round !== undefined) return p.round * 60_000 + 60_000;
  const close = getMarket(p.marketId)?.closesAt;
  if (close !== undefined) return close;
  return Date.now() + (3 + (hashId(p.marketId) % 118)) * 86_400_000;
}

/** "1mo 4d 3h"-style countdown to resolution. */
export function fmtResolveEta(ms: number) {
  if (ms <= 0) return "resolving…";
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  if (d >= 30) return `${Math.floor(d / 30)}mo ${d % 30}d ${h}h`;
  if (d >= 1) return `${d}d ${h}h`;
  if (h >= 1) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Short local date + time, e.g. "24 Oct 2026, 16:15". */
export function fmtDateTime(ts: number) {
  return new Date(ts).toLocaleString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

// ---- Dynamic categories: admin-created categories join filter pills globally ----
const baseCats: string[] = categories.slice(1);
let extraCategories: string[] = (() => {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem("polka_custom_categories") || "[]");
  } catch {
    return [];
  }
})();
let catVersion = 0;
const catListeners = new Set<() => void>();

export function addCategory(name: string) {
  const c = name.trim();
  if (!c) return false;
  const exists = [...baseCats, ...extraCategories].some(
    (x) => x.toLowerCase() === c.toLowerCase(),
  );
  if (!exists) {
    extraCategories = [...extraCategories, c];
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("polka_custom_categories", JSON.stringify(extraCategories));
      } catch {}
    }
    catVersion++;
    catListeners.forEach((l) => l());
  }
  return true;
}

function subscribeCats(cb: () => void) {
  catListeners.add(cb);
  return () => void catListeners.delete(cb);
}

/** Reactive category list: dynamically includes all categories from active markets + custom ones */
export function useCategories() {
  useSyncExternalStore(subscribeCats, () => catVersion, () => catVersion);
  const marketCats = Array.from(new Set(markets.map((m) => m.category).filter(Boolean)));
  const all = Array.from(new Set([...baseCats, ...extraCategories, ...marketCats]));
  return ["All", ...all];
}

/** Probability path recorded for live-priced binary markets (daily crypto rounds). Starts empty; only real ticks. */
const liveHistory: Record<string, Point[]> = {};
export function getLiveHistory(id: string): Point[] {
  return liveHistory[id] ?? [];
}

/** Reprice a binary market's Yes/No from an external model and record the point for its chart. */
export function setBinaryProb(id: string, yes: number, at = Date.now()) {
  const base = markets.find((m) => m.id === id);
  if (!base || base.outcomes.length !== 2) return;
  const p = Math.round(Math.min(0.98, Math.max(0.02, yes)) * 1000) / 1000;
  const ov = (overrides[id] ??= { probs: {}, volDelta: 0 });
  const prev = ov.probs[base.outcomes[0]!.id];
  const h = (liveHistory[id] ??= []);
  if (prev === p && h.length) return;
  ov.probs[base.outcomes[0]!.id] = p;
  ov.probs[base.outcomes[1]!.id] = Math.round((1 - p) * 1000) / 1000;
  h.push({ t: at, p });
  if (h.length > 2000) h.shift();
  version++;
  listeners.forEach((l) => l());
}

/** Replace the in-memory event list with public markets from the database. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapDbMarket(r: Record<string, any>): Market {
  const rawOutcomes = Array.isArray(r["outcomes"]) ? (r["outcomes"] as any[]) : [];
  const outcomes: Outcome[] = rawOutcomes.map((o, idx) => ({
    id: String(o.id || `o${idx}`),
    label: String(o.label || `Outcome ${idx + 1}`),
    prob: Number(o.prob ?? o.probability ?? 0.5),
    ...(o.img ? { img: String(o.img) } : {}),
  }));
  const thumb = (r["thumb"] as Market["thumb"] | null) ?? { text: String(r["category"] ?? "").slice(0, 3).toUpperCase(), tone: "primary" };

  const rawMusic = r["music"];
  const music = rawMusic
    ? {
        platform: (rawMusic.platform || "youtube") as "spotify" | "youtube",
        chart: String(rawMusic.chart || (rawMusic.topN ? `Top ${rawMusic.topN} KE` : "Top Songs KE")),
        artist: String(rawMusic.artist || ""),
        targetRank: Number(rawMusic.targetRank ?? rawMusic.targetCount ?? rawMusic.target ?? 20),
        ...(rawMusic.currentRank !== undefined || rawMusic.currentCount !== undefined || rawMusic.current !== undefined
          ? { currentRank: Number(rawMusic.currentRank ?? rawMusic.currentCount ?? rawMusic.current) }
          : {}),
        ...(rawMusic.movement ? { movement: String(rawMusic.movement) } : {}),
      }
    : undefined;

  const rawWeather = r["weather"];
  const weather = rawWeather
    ? {
        city: String(rawWeather.city || "Nairobi"),
        metric: (rawWeather.metric || "rain") as "rain" | "temperature" | "wind",
        target: Number(rawWeather.target ?? 1),
        current: rawWeather.current !== undefined ? Number(rawWeather.current) : undefined,
        unit: String(rawWeather.unit || (rawWeather.metric === "temperature" ? "°C" : "mm")),
      }
    : undefined;

  const rawCrypto = r["crypto"];
  const crypto = rawCrypto
    ? {
        sym: String(rawCrypto.sym || "BTC"),
        target: Number(rawCrypto.target ?? 0),
        currentPrice: rawCrypto.currentPrice !== undefined ? Number(rawCrypto.currentPrice) : undefined,
        unit: String(rawCrypto.unit || "$"),
      }
    : undefined;
  
  const rawVersus = r["versus"];
  const versus =
    rawVersus && rawVersus.left && rawVersus.right
      ? {
          platform: (rawVersus.platform || "youtube") as "youtube" | "tiktok" | "x" | "instagram",
          metric: (rawVersus.metric || "views") as "views" | "likes" | "subscribers" | "followers",
          mode: (rawVersus.mode || "gained") as "total" | "gained",
          left: {
            label: String(rawVersus.left.label || "Contender A"),
            ...(rawVersus.left.sourceUrl ? { sourceUrl: String(rawVersus.left.sourceUrl) } : {}),
            ...(rawVersus.left.thumbnail ? { thumbnail: String(rawVersus.left.thumbnail) } : {}),
            ...(rawVersus.left.start !== undefined ? { start: Number(rawVersus.left.start) } : {}),
            ...(rawVersus.left.current !== undefined ? { current: Number(rawVersus.left.current) } : {}),
            ...(rawVersus.left.color ? { color: String(rawVersus.left.color) } : {}),
          },
          right: {
            label: String(rawVersus.right.label || "Contender B"),
            ...(rawVersus.right.sourceUrl ? { sourceUrl: String(rawVersus.right.sourceUrl) } : {}),
            ...(rawVersus.right.thumbnail ? { thumbnail: String(rawVersus.right.thumbnail) } : {}),
            ...(rawVersus.right.start !== undefined ? { start: Number(rawVersus.right.start) } : {}),
            ...(rawVersus.right.current !== undefined ? { current: Number(rawVersus.right.current) } : {}),
            ...(rawVersus.right.color ? { color: String(rawVersus.right.color) } : {}),
          },
          ...(rawVersus.lastFetchedAt ? { lastFetchedAt: String(rawVersus.lastFetchedAt) } : {}),
          ...(rawVersus.syncCount !== undefined ? { syncCount: Number(rawVersus.syncCount) } : {}),
        }
      : undefined;

  return {
    id: String(r["id"]),
    question: String(r["title"] ?? ""),
    category: String(r["category"] ?? ""),
    thumb: r["image"] ? { ...thumb, img: String(r["image"]) } : thumb,
    volume: Number(r["traded"] ?? 0),
    endsLabel: String(r["ends"] ?? ""),
    outcomes,
    rules: String(r["rules"] ?? ""),
    oracle: String(r["oracle"] ?? ""),
    news: Array.isArray(r["news"]) ? (r["news"] as News[]) : [],
    comments: [],
    ...(r["hot"] ? { hot: { change: 0 } } : {}),
    ...(r["closes_at"] ? { closesAt: Date.parse(String(r["closes_at"])) } : {}),
    ...(r["created_at"] ? { createdAt: Date.parse(String(r["created_at"])) } : {}),
    ...(r["updated_at"] ? { updatedAt: Date.parse(String(r["updated_at"])) } : {}),
    featured: Boolean(r["featured"]),

    state: (r["state"] as MarketState) ?? "open",
    ...(r["winning_outcome"] ? { finalOutcome: String(r["winning_outcome"]) } : {}),
    ...(r["sport"] ? { sport: r["sport"] as NonNullable<Market["sport"]> } : {}),
    ...(r["embed_url"] ? { embedUrl: String(r["embed_url"]) } : {}),
    ...(r["embed_title"] ? { embedTitle: String(r["embed_title"]) } : {}),
    ...(r["embed_button_text"] ? { embedButtonText: String(r["embed_button_text"]) } : {}),
    ...(r["embed_icon"] ? { embedIcon: String(r["embed_icon"]) } : {}),
    ...(r["social"] ? { social: r["social"] as NonNullable<Market["social"]> } : {}),
    ...(weather ? { weather } : {}),
    ...(music ? { music } : {}),
    ...(crypto ? { crypto } : {}),
    ...(versus ? { versus } : {}),
    flat: Number(r["traded"] ?? 0) === 0,
  };
}


export function upsertMarket(market: Market) {
  const idx = markets.findIndex((m) => m.id === market.id);
  if (idx >= 0) {
    markets[idx] = market;
  } else {
    markets.unshift(market);
  }
  cache.clear();
  version++;
  listeners.forEach((l) => l());
}
export function replaceMarketsFromDb(rows: Array<any>) {
  const keepEat = markets.filter((m) => m.eat);
  const mapped: Market[] = rows.map((r) => mapDbMarket(r));
  markets.splice(0, markets.length, ...keepEat.filter((e) => !mapped.some((m) => m.id === e.id)), ...mapped);
  cache.clear();
  version++;
  listeners.forEach((l) => l());
}


import { vaultPost, useVault } from "@/lib/trading-rules";
import { makeCompressedImageDataUrl } from "@/lib/image-data-url";
import { releaseWithdrawal } from "@/lib/cashier.functions";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Download, Gavel, Wallet, Radio, RotateCcw, Play, ImagePlus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useStore } from "@/lib/store";
import { setAdmin, useAdmin } from "@/lib/admin";
import {
  editMarket,
  fmtDateTime,
  fmtKES,
  getMarket,
  markets,
  setMarketLifecycle,
  useMarketsVersion,
  useNowTick,
} from "@/lib/markets";
import { supabase } from "@/integrations/supabase/client";
import {
  DEFAULT_EVENT_POT_RAKE_BPS,
  cashierQuote,
  expiryBucket,
  extendMarketClose,
  settlementGuard,
  settlementPreview,
  solvencyCoverage,
} from "@/lib/trading-rules";
import { Tutorial } from "./Tutorial";
import { buildMarketPromoDefaults, marketToPromo, type PromoBannerItem } from "./PromoBanner";

export function exportLedger(name: string, rows: (string | number)[][]) {
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export function Metric({
  label,
  value,
  tone = "",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="border-b border-border py-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`num mt-2 text-2xl font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

type VaultRow = { id: string; entry_type: string; amount: number; ref_id: string | null; balance_after: number; created_at: string };

export function Treasury() {
  const { positions } = useStore();
  const [topup, setTopup] = useState(0);
  const [vaultBalance, setVaultBalance] = useState(0);
  const [totalPlayerBalances, setTotalPlayerBalances] = useState(0);
  const [ledgerEntries, setLedgerEntries] = useState<VaultRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadTreasuryData = () => {
    // 1. Live Vault balance and history from vault_ledger
    supabase
      .from("vault_ledger")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setLedgerEntries(data);
          const newest = data[0];
          if (newest) setVaultBalance(Number(newest.balance_after ?? 0));
        }
      });

    // 2. Sum of all player balances from Supabase profiles
    supabase
      .from("profiles")
      .select("balance")
      .then(({ data }) => {
        if (data) {
          const total = data.reduce((sum, p) => sum + Number(p.balance ?? 0), 0);
          setTotalPlayerBalances(total);
        }
      });
  };

  useEffect(() => {
    loadTreasuryData();
  }, []);

  const open = positions.filter((p) => p.status === "open" && p.marketId !== "flash");
  const liability = [...new Set(open.map((p) => p.marketId))].reduce((sum, id) => {
    const ps = open.filter((p) => p.marketId === id);
    return (
      sum +
      Math.max(
        0,
        ...[...new Set(ps.map((p) => p.outcome))].map(
          (outcome) => settlementPreview(ps, outcome).payout,
        ),
      )
    );
  }, 0);
  const cover = solvencyCoverage(vaultBalance, totalPlayerBalances, liability);
  const { settlements } = useCommandState();
  const realized = settlements.reduce((sum, s) => sum + s.rake, 0);
  const estimate = (open.reduce((sum, p) => sum + p.stake, 0) * DEFAULT_EVENT_POT_RAKE_BPS) / 10000;

  const handleTopup = async (direction: 1 | -1 = 1) => {
    if (topup <= 0) return;
    const delta = direction * topup;
    setLoading(true);
    const { error } = await supabase.rpc("vault_topup", {
      p_amount: delta,
      p_note: delta > 0 ? "Operator manual float top-up" : "Operator manual float adjustment (deduction)",
    });
    setLoading(false);
    if (error) {
      toast.error("Vault adjustment failed: " + error.message);
    } else {
      toast.success(`${delta > 0 ? "Added" : "Deducted"} ${fmtKES(topup)} in central vault ledger!`);
      setTopup(0);
      loadTreasuryData();
    }
  };


  return (
    <section className="space-y-6">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Wallet className="size-4 text-up" /> Central Vault & Treasury (Live Database)
      </div>
      <p className="text-xs text-muted-foreground">
        Live database float ledger. Market seeds draw from the vault; cashier deposits, Flash P&L, and rake settle here.
      </p>
      <div className="grid gap-x-6 sm:grid-cols-3">
        <Metric label="Live Central Vault Balance" value={fmtKES(vaultBalance)} tone="text-up font-bold" />
        <Metric label="Total Player Balances (All Users)" value={fmtKES(totalPlayerBalances)} />
        <Metric label="Active Open Liabilities · Worst Case" value={fmtKES(liability)} />
      </div>
      <label className="block max-w-xs text-xs text-muted-foreground">
        Top up Central Vault float (KES)
        <div className="mt-1 flex gap-2">
          <Input
            aria-label="Vault top-up"
            type="number"
            min="0"
            value={topup}
            onChange={(e) => setTopup(Math.max(0, Number(e.target.value) || 0))}
          />
                   <Button
            size="sm"
            disabled={topup <= 0 || loading}
            onClick={() => handleTopup(1)}
          >
            {loading ? "Posting..." : "+ Add Float"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={topup <= 0 || loading}
            onClick={() => handleTopup(-1)}
          >
            - Deduct Float
          </Button>

        </div>
      </label>
      <div className="max-h-56 overflow-auto border-y text-xs">
        {ledgerEntries.length === 0 && <p className="py-3 text-muted-foreground">No vault movements in database yet.</p>}
        {ledgerEntries.map((e) => (
          <div key={e.id} className="flex justify-between gap-3 border-b py-1.5 last:border-0">
            <span className="truncate">
              <b>{e.entry_type.toUpperCase()}</b>: {e.ref_id || "Direct float"} · {new Date(e.created_at).toLocaleString()}
            </span>
            <span className={`num shrink-0 font-mono ${Number(e.amount) >= 0 ? "text-up" : "text-down"}`}>
              {Number(e.amount) >= 0 ? "+" : ""}{fmtKES(Number(e.amount))} (Bal: {fmtKES(Number(e.balance_after))})
            </span>
          </div>
        ))}
      </div>
      <div className="border-y py-5">
        <div className="flex flex-wrap justify-between gap-3">
          <span className={`font-semibold ${cover.covered ? "text-up" : "text-chart-4"}`}>
            {cover.covered ? "100%+ COVERED" : "LOW FLOAT ALERT"}
          </span>
          <span className="num">{cover.percent.toFixed(1)}%</span>
        </div>
        <progress
          aria-label="Solvency coverage"
          max="100"
          value={Math.min(100, cover.percent)}
          className="mt-4 h-2 w-full accent-up"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Required cover {fmtKES(cover.required)} · total player balances + maximum open payouts
        </p>
      </div>
      <div className="grid gap-x-6 sm:grid-cols-2">
        <Metric label="Realized rake · guarded settlements" value={fmtKES(realized, 2)} />
        <Metric label="Unrealized rake · 5% open-stake estimate" value={fmtKES(estimate, 2)} />
      </div>
    </section>
  );
}


// React session state is shared by mounted command workspaces; no payment service or private data.
type SettlementRecord = { market: string; rake: number; payout: number };
type CommandState = { settlements: SettlementRecord[]; record: (r: SettlementRecord) => void };
const CommandContext = createContext<CommandState>({ settlements: [], record: () => {} });
export function CommandProvider({ children }: { children: ReactNode }) {
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  return (
    <CommandContext.Provider
      value={{ settlements, record: (r) => setSettlements((s) => [...s, r]) }}
    >
      {children}
    </CommandContext.Provider>
  );
}
function useCommandState() {
  return useContext(CommandContext);
}

export function MarketOperations() {
  useMarketsVersion();
  const now = useNowTick(1000);
  const { positions, user, settlePosition, voidPosition } = useStore();
  const { record } = useCommandState();
  const [filter, setFilter] = useState("expired");
  const [mid, setMid] = useState(markets[0]?.id ?? "");
  const [guard, setGuard] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [verified, setVerified] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const m = getMarket(mid);
  const ledger = positions.filter((p) => p.marketId === mid && p.status === "open");
  const preview = settlementPreview(ledger, outcome);
  const pool = ledger.reduce((s, p) => s + p.stake, 0);
  const rows = markets
    .map((base) => getMarket(base.id) ?? base)
    .filter((x) => x.state !== "settled" && expiryBucket(x.closesAt, now) === filter);
    const settle = () => {
    if (!m || m.state === "settled" || !settlementGuard(verified, confirmation) || !outcome) return;
    ledger.forEach((p) =>
      outcome === "VOID" ? voidPosition(p.id) : settlePosition(p.id, p.outcome === outcome),
    );
    setMarketLifecycle(mid, {
      state: "settled",
      finalOutcome: outcome === "VOID" ? "VOID / REFUND" : outcome,
    });
    setAdmin((s) => ({
      resolutions: {
        ...s.resolutions,
        [mid]: { marketId: mid, outcome, markedAt: Date.now(), final: true, challenges: [] },
      },
    }));
    record({ market: mid, rake: preview.rake, payout: preview.payout });
    setGuard(false);
    void supabase
      .from("markets")
      .update({
        state: "settled",
        winning_outcome: outcome === "VOID" ? "VOID" : outcome,
        resolved: true,
      })
      .eq("id", mid)
      .then(({ error }) => {
        if (error) toast.error("Database settlement error: " + error.message);
        else toast.success("Market settled live in database across all devices!");
      });
  };

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-4 text-lg font-semibold">Expiry & settlement clock</h2>
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            ["expired", "Expired · awaiting gavel"],
            ["soon", "Closing soon · <24h"],
            ["scheduled", "Scheduled"],
          ].map(([id, label]) => (
            <Button
              key={id}
              variant={filter === id ? "secondary" : "ghost"}
              onClick={() => setFilter(id ?? "expired")}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="divide-y">
          {rows.map((x) => {
            const seconds = Math.max(0, Math.floor(((x.closesAt ?? now) - now) / 1000));
            const clock = `${String(Math.floor(seconds / 3600)).padStart(2, "0")}:${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
            return (
              <div key={x.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-0 flex-1 basis-64">
                  <Button
                    className="h-auto whitespace-normal p-0 text-left"
                    variant="link"
                    onClick={() => setMid(x.id)}
                  >
                    {x.question}
                  </Button>
                  <p className="num mt-1 text-xs text-muted-foreground">
                    {x.closesAt
                      ? x.closesAt <= now
                        ? "Expired"
                        : clock
                      : "Close time not supplied"}
                  </p>
                </div>
                <div className="flex gap-1">
                  {([2, 6, 24] as const).map((h) => (
                    <Button
                      key={h}
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        editMarket(x.id, { closesAt: extendMarketClose(x.closesAt, now, h) })
                      }
                    >
                      +{h}h
                    </Button>
                  ))}
                </div>
              </div>
            );
          })}
          {!rows.length && (
            <p className="py-6 text-sm text-muted-foreground">No markets in this queue.</p>
          )}
        </div>
      </section>
      <section className="border-t pt-6">
        <h2 className="mb-4 text-lg font-semibold">Live exposure & traders ledger</h2>
        <select
          aria-label="Exposure market"
          className="input-field"
          value={mid}
          onChange={(e) => setMid(e.target.value)}
        >
          {markets.map((x) => (
            <option key={x.id} value={x.id}>
              {x.question}
            </option>
          ))}
        </select>
        {m && (
          <>
            <div className="grid gap-x-6 sm:grid-cols-3">
              <Metric label="Total session pool" value={fmtKES(pool)} />
              <Metric
                label="Maximum payout liability · quoted odds"
                value={fmtKES(
                  Math.max(0, ...m.outcomes.map((o) => settlementPreview(ledger, o.label).payout)),
                )}
              />
              <Metric label="Market state" value={m.state ?? "open"} />
            </div>
            <div className="my-4 flex flex-wrap gap-4">
              {m.outcomes.map((o) => (
                <span key={o.id} className="text-xs">
                  {o.label}:{" "}
                  <b className="num">
                    {fmtKES(
                      ledger.filter((p) => p.outcome === o.label).reduce((s, p) => s + p.stake, 0),
                    )}
                  </b>
                </span>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    {[
                      "Trader handle",
                      "Phone (254…)",
                      "Outcome",
                      "Stake (KES)",
                      "Odds",
                      "Potential payout",
                      "Timestamp",
                    ].map((h) => (
                      <th className="py-3" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ledger.map((p) => (
                    <tr key={p.id} className="border-t">
                      <td className="py-3">@{user?.handle}</td>
                      <td>{user?.phone || "Not supplied"}</td>
                      <td>{p.outcome}</td>
                      <td className="num">{fmtKES(p.stake)}</td>
                      <td className="num">{p.mult.toFixed(2)}x</td>
                      <td className="num">{fmtKES(p.stake * p.mult, 2)}</td>
                      <td>{p.placedAt ? fmtDateTime(p.placedAt) : p.placed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!ledger.length && (
              <p className="my-4 text-xs text-muted-foreground">
                No open positions in this session.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                variant="outline"
                onClick={() =>
                  exportLedger(`polka-${mid}-ledger.csv`, [
                    [
                      "Trader",
                      "Phone",
                      "Outcome",
                      "Stake KES",
                      "Odds",
                      "Potential payout",
                      "Timestamp",
                    ],
                    ...ledger.map((p) => [
                      user?.handle ?? "",
                      user?.phone ?? "",
                      p.outcome,
                      p.stake,
                      p.mult,
                      p.stake * p.mult,
                      p.placedAt ? fmtDateTime(p.placedAt) : p.placed,
                    ]),
                  ])
                }
              >
                <Download />
                Export ledger (CSV)
              </Button>
              <Button
                disabled={m.state === "settled"}
                onClick={() => {
                  setOutcome(m.outcomes[0]?.label ?? "");
                  setVerified(false);
                  setConfirmation("");
                  setGuard(true);
                }}
              >
                <Gavel />
                Settle market
              </Button>
            </div>
          </>
        )}
      </section>
      <Dialog open={guard} onOpenChange={setGuard}>
        <DialogContent>
          <DialogTitle>Settlement confirmation</DialogTitle>
          <DialogDescription>
            Preview settlement credits this session wallet only. Verify the official result before
            dispatch.
          </DialogDescription>
          <select
            aria-label="Settlement outcome"
            className="input-field"
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
          >
            {m?.outcomes.map((o) => (
              <option key={o.id}>{o.label}</option>
            ))}
            <option value="VOID">VOID / REFUND (100% Return)</option>
          </select>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              Winning traders<p className="num mt-2 text-lg">{preview.count ? 1 : 0}</p>
              <span className="text-muted-foreground">{preview.count} positions</span>
            </div>
            <div>
              Total payout<p className="num mt-2">{fmtKES(preview.payout, 2)}</p>
            </div>
            <div>
              5% losing-pot rake<p className="num mt-2">{fmtKES(preview.rake, 2)}</p>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={verified} onCheckedChange={(v) => setVerified(v === true)} />I have
            verified official sources
          </label>
          <Input
            aria-label="Type CONFIRM"
            placeholder="Type CONFIRM"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
          />
          <Button
            className="h-auto whitespace-normal py-3"
            disabled={!settlementGuard(verified, confirmation) || !outcome}
            onClick={settle}
          >
            <Gavel />
            Swing gavel & dispatch payouts (preview)
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CashierOperations() {
  const { cashierLog, user, pushNotif } = useStore();
  const { triggers } = useAdmin();
  const [states, setStates] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
   const [realTxs, setRealTxs] = useState<any[]>([]);
 useEffect(() => {
    supabase
      .from("cashier_transactions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        if (data) {
          setRealTxs(
                       data.map((t) => ({
              id: t.id,
              phone: t.phone,
              amount: Number(t.amount),
              fee: Number(t.fee ?? 0),
              net: Number(t.net ?? t.amount),
              status: t.status ?? "pending",
              type: t.type,
              at: Date.parse(t.created_at),
              receipt: t.reference ?? t.mpesa_receipt ?? "",
              created_at: t.created_at,
              reference: t.reference ?? t.mpesa_receipt ?? "",
            }))

          );
        }
      });
  }, []);

  const queue = realTxs.filter((t) => t.type === "withdrawal" || t.type === "payout");

   const audit = realTxs.filter((t) =>
    `${t.phone} ${t.receipt} ${t.status} ${t.type}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-lg font-semibold">Pending M-Pesa cash-out queue</h2>
        <p className="my-2 text-xs text-muted-foreground">
          Session withdrawal receipts · release changes the review status only; no second wallet
          debit or real transfer.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr>
                {[
                  "Requested time",
                  "Handle",
                  "Phone",
                  "Amount",
                  "Transfer fee",
                  "Net dispatched",
                  "Status",
                  "Actions",
                ].map((h) => (
                  <th key={h} className="py-3 text-muted-foreground">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {queue.map((t) => {
                const quote = cashierQuote(t.amount, false);
                const status = states[t.id] ?? "pending";
                return (
                  <tr key={t.id} className="border-t">
                    <td className="py-4">{fmtDateTime(t.at)}</td>
                    <td className="font-mono text-[11px]">{t.phone ? `@${t.phone.slice(-4)}` : "Trader"}</td>

                    <td>{t.phone || "Not supplied"}</td>
                    <td>{fmtKES(t.amount)}</td>
                    <td>{fmtKES(quote.fee)}</td>
                    <td>{fmtKES(quote.net)}</td>
                    <td className={status === "released" ? "text-up" : status === "processing" ? "text-chart-4" : "text-muted-foreground"}>{status}</td>
                    <td>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={status === "released" || status === "processing"}
                          onClick={() => {
                            setStates((s) => ({ ...s, [t.id]: "processing" }));
                            releaseWithdrawal({ data: { id: t.id } })
                              .then(() => {
                                setStates((s) => ({ ...s, [t.id]: "released" }));
                                toast.success("Payout dispatched live via PalPluss M-Pesa B2C!");
                                if (triggers.withdrawal) {
                                  pushNotif({
                                    kind: "mpesa",
                                    title: "Withdrawal dispatched",
                                    body: `${fmtKES(quote.net)} · ${t.receipt}`,
                                  });
                                }
                              })
                              .catch((err: Error) => {
                                setStates((s) => ({ ...s, [t.id]: "failed" }));
                                toast.error("Payout dispatch failed: " + (err.message || "Unknown error"));
                              });
                          }}
                        >
                          Release via PalPluss M-Pesa
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          disabled={status === "released"}
                          onClick={() =>
                            setStates((s) => ({
                              ...s,
                              [t.id]: status === "held" ? "pending" : "held",
                            }))
                          }
                        >
                          {status === "held" ? "Resume review" : "Flag / hold"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!queue.length && (
          <p className="py-6 text-sm text-muted-foreground">No session cash-out requests.</p>
        )}
      </section>
      <section className="border-t pt-6">
        <h2 className="mb-4 text-lg font-semibold">Transaction audit feed</h2>
        <Input
          aria-label="Search transaction audit"
          placeholder="Phone, handle or M-Pesa reference"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="mt-4 divide-y">
          {audit.map((t) => (
            <div key={t.id} className="flex flex-wrap justify-between gap-2 py-3 text-xs">
              <span>
                {fmtDateTime(t.at)} · @{user?.handle} · {user?.phone || "No phone"}
              </span>
              <span>
                {t.receipt} · {t.kind} · {fmtKES(t.amount)}
              </span>
            </div>
          ))}
        </div>
        {!audit.length && (
          <p className="py-6 text-xs text-muted-foreground">No matching transactions.</p>
        )}
        <Button
          variant="outline"
                  onClick={() =>
            exportLedger("polka-transactions.csv", [
              ["Time", "Phone", "Reference", "Type", "Status", "KES"],
              ...audit.map((t) => [
                fmtDateTime(t.at),
                t.phone || "",
                t.receipt,
                t.type,
                t.status,
                t.amount,
              ]),
            ])
          }

        >
          <Download />
          Export audit CSV
        </Button>
      </section>
    </div>
  );
}

export function PromoManager() {
  const [banners, setBanners] = useState<PromoBannerItem[]>(() => buildMarketPromoDefaults(markets));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const loadBanners = async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "promo_banners")
        .maybeSingle();
      if (!active) return;
      if (error) {
        toast.error("Promo banners could not be loaded: " + error.message);
      } else if (Array.isArray(data?.value)) {
        setBanners(data.value as unknown as PromoBannerItem[]);
      }
      setLoading(false);
    };
    void loadBanners();
    return () => {
      active = false;
    };
  }, []);

  const patchBanner = (id: string, patch: Partial<PromoBannerItem>) => {
    setBanners((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const addBanner = () => {
    setBanners((items) => [
      ...items,
      {
        id: `promo-${crypto.randomUUID()}`,
        title: "New promotion",
        subtitle: "",
        cta: "Explore",
        href: "/",
        image: "",
        mark: "PK",
        gradient: "ruby",
        textTone: "light",
        active: true,
        vignette: true,
        shadow: true,
      },
    ]);
  };
  const quickAddMarket = (marketId: string) => {
    const market = markets.find((m) => m.id === marketId);
    if (!market) return;
    setBanners((items) =>
      items.length >= 4 || items.some((item) => item.marketId === market.id)
        ? items
        : [
            ...items,
            marketToPromo(
              {
                id: market.id,
                question: market.question,
                category: market.category,
                image: market.thumb.img,
                mark: market.thumb.text,
              },
              items.length,
            ),
          ],
    );
  };
  const pickable = markets.filter(
    (m) => m.state === "open" && !banners.some((b) => b.marketId === m.id),
  );


  const canSave = banners.length <= 4 && banners.every((banner) => {
    const validHref = (banner.href.startsWith("/") && !banner.href.startsWith("//")) || banner.href.startsWith("https://");
    return Boolean(banner.id.trim() && banner.title.trim() && banner.cta.trim() && validHref && (!banner.image || banner.image.startsWith("https://")));
  });

  const saveBanners = async () => {
    setSaving(true);
    const { error } = await supabase.rpc("save_promo_banners", { p_value: banners });
    setSaving(false);
    if (error) toast.error("Promo banner save failed: " + error.message);
    else toast.success("Promo banners saved and published.");
  };

  return (
    <section className="space-y-4 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Promo banners</h2>
          <p className="text-xs text-muted-foreground">Choose the featured cards shown above market search.</p>
        </div>
                <div className="flex flex-wrap gap-2">
          <select
            aria-label="Quick add a market"
            value=""
            disabled={loading || banners.length >= 4 || pickable.length === 0}
            onChange={(event) => quickAddMarket(event.target.value)}
            className="h-9 max-w-[220px] rounded-md border border-input bg-background px-3 text-sm text-foreground"
          >
            <option value="">Quick add market…</option>
            {pickable.map((m) => (
              <option key={m.id} value={m.id}>
                {m.question}
              </option>
            ))}
          </select>

          <Button type="button" variant="outline" disabled={loading || banners.length >= 4} onClick={addBanner}>
            Add card
          </Button>
          <Button type="button" disabled={loading || saving || !canSave} onClick={() => void saveBanners()}>
            {saving ? "Saving…" : "Save banners"}
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading saved banners…</p>
      ) : banners.length === 0 ? (
        <p className="text-sm text-muted-foreground">No banner cards yet. Add a card to publish one.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {banners.map((banner, index) => (
            <article key={banner.id} className="space-y-3 rounded-lg border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">Card {index + 1}</h3>
                <Button type="button" variant="outline" size="sm" onClick={() => setBanners((items) => items.filter((item) => item.id !== banner.id))}>
                  Remove
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-medium">
                  Title
                  <Input maxLength={100} value={banner.title} onChange={(event) => patchBanner(banner.id, { title: event.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Subtitle
                  <Input maxLength={140} value={banner.subtitle} onChange={(event) => patchBanner(banner.id, { subtitle: event.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Button text
                  <Input maxLength={40} value={banner.cta} onChange={(event) => patchBanner(banner.id, { cta: event.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Click-through link
                  <Input value={banner.href} placeholder="/market/market-id or https://…" onChange={(event) => patchBanner(banner.id, { href: event.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium sm:col-span-2">
                  Image URL (HTTPS)
                  <Input value={banner.image} placeholder="https://…" onChange={(event) => patchBanner(banner.id, { image: event.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Background colors
                  <select
                    value={banner.gradient}
                    onChange={(event) => patchBanner(banner.id, { gradient: event.target.value as PromoBannerItem["gradient"] })}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="ruby">Coral / ruby</option>
                    <option value="cobalt">Blue / cobalt</option>
                    <option value="violet">Violet</option>
                    <option value="teal">Teal / green</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Text color
                  <select
                    value={banner.textTone}
                    onChange={(event) => patchBanner(banner.id, { textTone: event.target.value as PromoBannerItem["textTone"] })}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                  >
                    <option value="light">White</option>
                    <option value="dark">Dark</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2 border-t pt-3 text-xs">
                <label className="flex items-center gap-2">
                  <Checkbox checked={banner.active} onCheckedChange={(checked) => patchBanner(banner.id, { active: checked === true })} />
                  Published
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox checked={banner.vignette} onCheckedChange={(checked) => patchBanner(banner.id, { vignette: checked === true })} />
                  Vignette
                </label>
                <label className="flex items-center gap-2">
                  <Checkbox checked={banner.shadow} onCheckedChange={(checked) => patchBanner(banner.id, { shadow: checked === true })} />
                  Card shadow
                </label>
              </div>
            </article>
          ))}
        </div>
      )}
         {!canSave && !loading && <p className="text-xs text-destructive">Check that each card has a title, button text, a valid internal or HTTPS link, and an HTTPS image URL.</p>}
    </section>
  );
}

function BannerImageUploader({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    setUploading(true);
    try {
      const dataUrl = await makeCompressedImageDataUrl(file, {
        maxDimension: 1440,
        maxBytes: 140 * 1024,
      });
      onChange(dataUrl);
      toast.success("Image compressed and ready to save.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The image could not be prepared.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-foreground">{label}</span>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
        {value ? (
          <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary">
            <img src={value} alt="Preview" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange("")}
              className="absolute inset-0 flex items-center justify-center bg-background/85 text-[10px] font-bold text-foreground opacity-0 transition-opacity hover:opacity-100"
            >
              Clear
            </button>
          </div>
        ) : (
          <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-dashed border-border text-muted-foreground">
            <ImagePlus className="size-5" />
          </div>
        )}

        <div className="flex w-full flex-1 flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary">
            <Upload className="size-3.5" />
            <span>{uploading ? "Compressing…" : value ? "Replace File" : "Upload Image"}</span>
            <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={handleFile} />
          </label>
          <Input
            value={value.startsWith("data:") ? "" : value}
            placeholder={value.startsWith("data:") ? "Uploaded from device" : "Or paste HTTPS image URL"}
            onChange={(e) => onChange(e.target.value)}
            className="min-w-[180px] flex-1 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
export interface DerbySlideAdmin {
  id: string;
  title: string;
  subtitle: string;
  purse: string;
  entry: string;
  timeLeft: string;
  img: string;
}


export function DerbyCarouselManager() {
  const [slides, setSlides] = useState<DerbySlideAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    const loadSlides = async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "derby_banners")
        .maybeSingle();

      if (!active) return;
      if (!error && Array.isArray(data?.value)) {
        setSlides(data.value as unknown as DerbySlideAdmin[]);
      }

      setLoading(false);
    };
    void loadSlides();
    return () => {
      active = false;
    };
  }, []);

  const addSlide = () => {
    setSlides((prev) => [
      ...prev,
      {
        id: `derby-${crypto.randomUUID()}`,
        title: "New Derby Competition",
        subtitle: "Select 3 tokens and race for the pool.",
        purse: "KES 25,000",
        entry: "KES 100",
        timeLeft: "15m 00s",
        img: "",
      },
    ]);
  };

  const removeSlide = (id: string) => {
    setSlides((prev) => prev.filter((s) => s.id !== id));
  };

  const patchSlide = (id: string, patch: Partial<DerbySlideAdmin>) => {
    setSlides((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const saveSlides = async () => {
    const payloadBytes = new TextEncoder().encode(JSON.stringify(slides)).byteLength;
    if (payloadBytes > 1_500_000) {
      toast.error("Carousel images are too large. Re-upload them so they can be compressed before saving.");
      return;
    }
    setSaving(true);
       const { error } = await supabase
      .from("site_settings")
      .upsert(
        {
          key: "derby_banners",
                  value: slides as any,
          is_public: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "key" }
      );


    setSaving(false);
    if (error) {
      toast.error("Failed to save Derby slides: " + error.message);
    } else {
      toast.success("Derby card carousel saved & updated globally!");
    }
  };

  return (
    <section className="space-y-4 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Crypto Derby Card Banners & Carousel</h2>
          <p className="text-xs text-muted-foreground">
            Upload illustration images, configure purses, titles, and swipe carousel for the Derby feed card.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={loading || slides.length >= 6} onClick={addSlide}>
            Add Slide
          </Button>
          <Button type="button" disabled={loading || saving} onClick={saveSlides}>
            {saving ? "Saving…" : "Save Derby Carousel"}
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading Derby slides…</p>
      ) : slides.length === 0 ? (
        <p className="text-sm text-muted-foreground">No slides configured. Add a slide to publish.</p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {slides.map((slide, idx) => (
            <article key={slide.id} className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary">Slide #{idx + 1}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => removeSlide(slide.id)}>
                  Remove
                </Button>
              </div>

              <BannerImageUploader
                label="Illustration Banner (Image file or HTTPS URL)"
                value={slide.img}
                onChange={(img) => patchSlide(slide.id, { img })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-medium">
                  Title
                  <Input value={slide.title} onChange={(e) => patchSlide(slide.id, { title: e.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Subtitle
                  <Input value={slide.subtitle} onChange={(e) => patchSlide(slide.id, { subtitle: e.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Prize Purse (e.g. KES 50,000)
                  <Input value={slide.purse} onChange={(e) => patchSlide(slide.id, { purse: e.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium">
                  Entry Fee (e.g. KES 100)
                  <Input value={slide.entry} onChange={(e) => patchSlide(slide.id, { entry: e.target.value })} />
                </label>
                <label className="space-y-1 text-xs font-medium sm:col-span-2">
                  Timer Badge Text (e.g. 04m 12s left)
                  <Input value={slide.timeLeft} onChange={(e) => patchSlide(slide.id, { timeLeft: e.target.value })} />
                </label>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function BroadcastOperations() {

  const { alert, triggers } = useAdmin();
  const [text, setText] = useState(alert?.text ?? "");
  const [tone, setTone] = useState<"amber" | "red">(alert?.tone ?? "amber");

  useEffect(() => {
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "site_alert")
      .maybeSingle()
      .then(({ data }) => {
        const val = data?.value as { text?: string; tone?: "amber" | "red" } | undefined;
        if (val && typeof val.text === "string") {
          setText(val.text);
          setTone(val.tone === "red" ? "red" : "amber");
        }
      });
  }, []);
  const [tutorial, setTutorial] = useState<"home" | "flash" | null>(null);
  const [run, setRun] = useState(0);
  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold">Global status broadcast</h2>
      <Input
        aria-label="Broadcast message"
        placeholder="Platform alert"
        maxLength={240}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant={tone === "amber" ? "secondary" : "outline"}
          onClick={() => setTone("amber")}
        >
          Amber · maintenance
        </Button>
        <Button variant={tone === "red" ? "destructive" : "outline"} onClick={() => setTone("red")}>
          Red · incident
        </Button>
                     <Button
          disabled={!text.trim()}
          onClick={async () => {
            const alertData = { text: text.trim(), tone };
            setAdmin({ alert: alertData });
            const { error } = await supabase.rpc("dispatch_site_alert", {
              p_text: text.trim(),
              p_tone: tone,
            });
            if (error) {
              // Fallback to direct upsert if RPC is pending
              const { error: upsertErr } = await supabase.from("site_settings").upsert({
                key: "site_alert",
                value: alertData,
                is_public: true,
                updated_at: new Date().toISOString(),
              });
              if (upsertErr) toast.error("Broadcast failed: " + upsertErr.message);
              else toast.success("Broadcast dispatched globally across all devices!");
            } else {
              toast.success("Broadcast dispatched globally across all devices!");
            }
          }}
        >
          <Radio />
          Dispatch banner
        </Button>
        <Button
          variant="outline"
          onClick={async () => {
            setAdmin({ alert: null });
            setText("");
            const { error } = await supabase.rpc("dispatch_site_alert", {
              p_text: "",
              p_tone: "amber",
            });
            if (error) {
              void supabase.from("site_settings").upsert({
                key: "site_alert",
                value: { text: "", tone: "amber" },
                is_public: true,
                updated_at: new Date().toISOString(),
              });
            }
            toast.success("Broadcast banner cleared globally!");
          }}
        >
          Clear banner
        </Button>


      </div>
      <div className="border-t pt-5">
        <h2 className="mb-4 font-semibold">Automated notification triggers</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["won", "Market won"],
              ["voided", "Market voided"],
              ["withdrawal", "Withdrawal dispatched"],
              ["account", "Account actions"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 text-sm">
              <Checkbox
                checked={triggers[key]}
                onCheckedChange={(v) => setAdmin({ triggers: { ...triggers, [key]: v === true } })}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
      <div className="border-t pt-5">
        <h2 className="mb-4 font-semibold">Tutorial management</h2>
        {(["home", "flash"] as const).map((variant) => (
          <div key={variant} className="mb-3 flex flex-wrap items-center gap-3">
            <span className="w-20 text-sm capitalize">{variant}</span>
            <Button
              variant="outline"
              onClick={() => {
                setTutorial(variant);
                setRun((n) => n + 1);
              }}
            >
              <Play />
              Preview
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                localStorage.removeItem(
                  variant === "flash" ? "polka-seen-flash-tutorial" : "polka_onboarded_home",
                );
                setTutorial(variant);
                setRun((n) => n + 1);
              }}
            >
              <RotateCcw />
              Reset onboarding
            </Button>
          </div>
        ))}
      </div>
      {tutorial && <Tutorial key={`${tutorial}-${run}`} variant={tutorial} forceOpen />}
    </section>
  );
}

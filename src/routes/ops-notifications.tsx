import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { Btn3D } from "@/components/polka/ui";
import { getPushDashboard, sendPushCampaign } from "@/lib/push.functions";

export const Route = createFileRoute("/ops-notifications")({
  head: () => ({ meta: [{ title: "Notifications | Polka Ops" }, { name: "robots", content: "noindex" }] }),
  component: NotificationsDashboard,
});

type Campaign = {
  id: string;
  title: string;
  body: string;
  url: string;
  audience: string;
  sent: number;
  failed: number;
  removed: number;
  clicks: number;
  created_at: string;
};
type Dash = { devices: number; subscribers: number; totalUsers: number; campaigns: Campaign[] };
type Audience = "self" | "user" | "all";

const templates = [
  { label: "New market", title: "🔥 New market just dropped", body: "Take your position before the odds move.", url: "/" },
  { label: "Closing soon", title: "⏳ Markets closing soon", body: "Last chance to trade before these markets lock.", url: "/" },
  { label: "Come back", title: "We miss you on Polka 👋", body: "New markets on politics, football and more are live.", url: "/" },
  { label: "Deposit nudge", title: "Top up in seconds with M-Pesa", body: "Deposit and trade today's hottest markets.", url: "/cashier" },
];

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function NotificationsDashboard() {
  const { user, openAuth } = useStore();
  const [dash, setDash] = useState<Dash | null>(null);
  const [err, setErr] = useState("");
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", url: "/", image: "", audience: "self" as Audience, handle: "" });

  const load = useCallback(async () => {
    try {
      setDash((await getPushDashboard()) as Dash);
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load");
    }
  }, []);
  useEffect(() => {
    if (user) load();
  }, [user, load]);

  const shell = (children: ReactNode) => (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Notifications</h1>
        <Link to="/admin" className="text-sm text-primary">Back to admin</Link>
      </div>
      {children}
    </div>
  );

  if (!user)
    return shell(
      <Btn3D onClick={() => openAuth()} variant="primary" className="h-11 px-6">
        Log in
      </Btn3D>,
    );
  if (err) return shell(<p className="text-sm text-down">{err}</p>);
  if (!dash) return shell(<p className="text-sm text-muted-foreground">Loading…</p>);

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const optIn = dash.totalUsers ? Math.round((dash.subscribers / dash.totalUsers) * 100) : 0;
  const totals = dash.campaigns.reduce((a, c) => ({ sent: a.sent + c.sent, clicks: a.clicks + c.clicks }), { sent: 0, clicks: 0 });
  const ctr = totals.sent ? Math.round((totals.clicks / totals.sent) * 100) : 0;

  const send = async () => {
    if (!form.title.trim() || !form.body.trim()) return toast.error("Add a title and message");
    if (form.audience === "user" && !form.handle.trim()) return toast.error("Add the trader's @handle");
    if (form.audience === "all" && !window.confirm(`Send to all ${dash.devices} devices?`)) return;
    setSending(true);
    try {
      const r = await sendPushCampaign({
        data: { ...form, image: form.image.trim() || undefined, handle: form.handle || undefined },
      });
      toast.success(`Sent to ${r.sent} device(s)${r.failed ? ` · ${r.failed} failed` : ""}`);
      if (form.audience !== "self") setForm((f) => ({ ...f, title: "", body: "", image: "" }));
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send");
    } finally {
      setSending(false);
    }
  };

  return shell(
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Traders with alerts on" value={dash.subscribers} hint={`${optIn}% of ${dash.totalUsers} sign-ups`} />
        <Stat label="Devices" value={dash.devices} />
        <Stat label="Alerts delivered" value={totals.sent} hint="last 50 campaigns" />
        <Stat label="Tap rate" value={`${ctr}%`} hint={`${totals.clicks} taps`} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-3 rounded-xl border p-4">
          <h2 className="font-semibold">New alert</h2>
          <div className="flex flex-wrap gap-2">
            {templates.map((t) => (
              <Btn3D
                key={t.label}
                variant="surface"
                className="h-8 px-3 text-xs"
                onClick={() => setForm((f) => ({ ...f, title: t.title, body: t.body, url: t.url }))}
              >
                {t.label}
              </Btn3D>
            ))}
          </div>
          <label className="block text-xs text-muted-foreground">
            Title ({form.title.length}/80)
            <input className="input-field mt-1" maxLength={80} value={form.title} onChange={(e) => set("title", e.target.value)} />
          </label>
          <label className="block text-xs text-muted-foreground">
            Message ({form.body.length}/240)
            <textarea className="input-field mt-1 min-h-20" maxLength={240} value={form.body} onChange={(e) => set("body", e.target.value)} />
          </label>
          <label className="block text-xs text-muted-foreground">
            Opens page (e.g. /market/abc123)
            <input className="input-field mt-1" value={form.url} onChange={(e) => set("url", e.target.value)} />
          </label>
          <label className="block text-xs text-muted-foreground">
            Image URL (optional, shows on Android/desktop)
            <input className="input-field mt-1" value={form.image} onChange={(e) => set("image", e.target.value)} />
          </label>
          <div className="space-y-2 text-sm">
            <p className="text-xs text-muted-foreground">Send to</p>
            {(
              [
                ["self", "Test: only my devices"],
                ["user", "One trader"],
                ["all", `Everyone with alerts on (${dash.devices} devices)`],
              ] as [Audience, string][]
            ).map(([v, l]) => (
              <label key={v} className="flex items-center gap-2">
                <input type="radio" name="aud" checked={form.audience === v} onChange={() => set("audience", v)} />
                {l}
              </label>
            ))}
            {form.audience === "user" && (
              <input className="input-field" placeholder="@handle" value={form.handle} onChange={(e) => set("handle", e.target.value)} />
            )}
          </div>
          <Btn3D variant="primary" className="h-11 w-full" disabled={sending} onClick={send}>
            {sending ? "Sending…" : "Send alert"}
          </Btn3D>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">Preview</h2>
          <div className="flex gap-3 rounded-2xl border bg-muted/40 p-3 shadow-sm">
            <img src="/icon-192.png" alt="" className="h-10 w-10 rounded-lg" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{form.title || "Your title"}</p>
              <p className="line-clamp-3 text-xs text-muted-foreground">{form.body || "Your message"}</p>
              {form.image && <img src={form.image} alt="" className="mt-2 max-h-32 rounded-lg object-cover" />}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Tip: send a test to yourself first. Keep titles short; phones cut them at about 40 characters.
          </p>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">History</h2>
        {dash.campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">No alerts sent yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="p-3">Alert</th>
                  <th className="p-3">To</th>
                  <th className="p-3">Delivered</th>
                  <th className="p-3">Taps</th>
                  <th className="p-3">Sent</th>
                </tr>
              </thead>
              <tbody>
                {dash.campaigns.map((c) => (
                  <tr key={c.id} className="border-t align-top">
                    <td className="p-3">
                      <p className="font-medium">{c.title}</p>
                      <p className="text-xs text-muted-foreground">{c.body}</p>
                    </td>
                    <td className="p-3">{c.audience}</td>
                    <td className="p-3">
                      {c.sent}
                      {c.failed ? <span className="text-down"> · {c.failed} failed</span> : null}
                    </td>
                    <td className="p-3">
                      {c.clicks}
                      {c.sent ? ` (${Math.round((c.clicks / c.sent) * 100)}%)` : ""}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString("en-KE")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>,
  );
}

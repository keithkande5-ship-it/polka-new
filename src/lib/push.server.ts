// Server-only: sends Web Push messages with the open-source @pushforge/builder library.
import { buildPushHTTPRequest } from "@pushforge/builder";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type PushPayload = {
  title: string;
  body: string;
  url?: string;
  image?: string | null;
  tag?: string;
  campaignId?: string;
};
type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

const db = supabaseAdmin as any; // new tables aren't in the generated types yet

export async function sendToSubscriptions(subs: Sub[], payload: PushPayload) {
  const raw = process.env["VAPID_PRIVATE_KEY"] ?? process.env["VAPID_SECRET_KEY"];
  if (!raw) throw new Error("VAPID_PRIVATE_KEY secret is missing");
  const privateJWK = JSON.parse(raw);
  const dead: string[] = [];
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < subs.length; i += 20) {
    await Promise.all(
      subs.slice(i, i + 20).map(async (s) => {
        try {
          const req = await buildPushHTTPRequest({
            privateJWK,
            subscription: { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            message: {
              payload,
              adminContact: "https://polka.co.ke",
              options: { ttl: 86400, urgency: "normal" },
            },
          });
          const res = await fetch(req.endpoint, { method: "POST", headers: req.headers, body: req.body });
          if (res.status === 404 || res.status === 410) dead.push(s.id);
          else if (res.ok) sent++;
          else failed++;
        } catch {
          failed++;
        }
      }),
    );
  }
  if (dead.length) await db.from("push_subscriptions").delete().in("id", dead);
  return { sent, failed, removed: dead.length };
}

/** Send one alert to every device a user has turned alerts on for. Never throws. */
export async function notifyUser(userId: string, payload: PushPayload) {
  try {
    const { data: subs } = await db
      .from("push_subscriptions")
      .select("id,endpoint,p256dh,auth")
      .eq("user_id", userId);
    if (!subs?.length) return { sent: 0, failed: 0, removed: 0 };
    return await sendToSubscriptions(subs, payload);
  } catch (e) {
    console.error("[push] notifyUser failed", e);
    return { sent: 0, failed: 1, removed: 0 };
  }
}

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any; // new tables aren't in the generated types yet
}

async function assertSuperAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "super_admin" });
  if (!data) throw new Error("Super admins only");
}

/** Save this device so the user can receive alerts. */
export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        endpoint: z.string().url().max(1000),
        keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(4).max(100) }),
        userAgent: z.string().max(300).optional(),
      })
      .parse(d),
  )
    .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: existing } = await db
      .from("push_subscriptions")
      .select("id")
      .eq("endpoint", data.endpoint)
      .maybeSingle();

    const { error } = await db.from("push_subscriptions").upsert(
      {
        user_id: context.userId,
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        user_agent: data.userAgent ?? null,
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error("Could not save this device");

     if (!existing) {
      const { sendToSubscriptions, getUserFirstName } = await import("./push.server");
      const firstName = await getUserFirstName(context.userId);
      await sendToSubscriptions(
        [{ id: "new", endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth }],
        {
          title: firstName ? `You're all set, ${firstName}! 🎉` : "Alerts are on! 🎉",
          body: "You'll get instant updates for M-Pesa deposits, withdrawals, and market results.",
          url: "/",
          tag: "polka-welcome-push",
        },
      ).catch(() => {});
    }
    return { ok: true };
  });

/** Forget this device. */
export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ endpoint: z.string().url().max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    await db.from("push_subscriptions").delete().eq("endpoint", data.endpoint).eq("user_id", context.userId);
    return { ok: true };
  });

/** Dashboard numbers + recent campaigns. */
export const getPushDashboard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuperAdmin(context);
    const db = await admin();
    const [devices, owners, users, campaigns] = await Promise.all([
      db.from("push_subscriptions").select("id", { count: "exact", head: true }),
      db.from("push_subscriptions").select("user_id").limit(20000),
      db.from("profiles").select("id", { count: "exact", head: true }),
      db.from("push_campaigns").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    const subscribers = new Set((owners.data ?? []).map((r: { user_id: string }) => r.user_id)).size;
    return {
      devices: devices.count ?? 0,
      subscribers,
      totalUsers: users.count ?? 0,
      campaigns: campaigns.data ?? [],
    };
  });

/** Compose and send a campaign: test to me, one trader, or everyone. */
export const sendPushCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        title: z.string().trim().min(1).max(80),
        body: z.string().trim().min(1).max(240),
        url: z.string().trim().max(300).default("/"),
        image: z.string().url().max(500).optional(),
        audience: z.enum(["self", "user", "all"]),
        handle: z.string().max(20).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSuperAdmin(context);
    const db = await admin();
    const { sendToSubscriptions } = await import("./push.server");

    let targetUserId: string | null = null;
    if (data.audience === "self") targetUserId = context.userId;
    if (data.audience === "user") {
      const handle = (data.handle ?? "").replace(/^@/, "").trim();
      const { data: p } = await db.from("profiles").select("id").ilike("handle", handle).maybeSingle();
      if (!p) throw new Error("No trader with that @handle");
      targetUserId = p.id;
    }

    let q = db.from("push_subscriptions").select("id,endpoint,p256dh,auth");
    if (targetUserId) q = q.eq("user_id", targetUserId);
    const { data: subs } = await q.limit(5000);
    if (!subs?.length) throw new Error("Nobody in this audience has alerts turned on yet");

    const url = data.url.startsWith("/") ? data.url : "/";
    const { data: camp, error } = await db
      .from("push_campaigns")
      .insert({
        title: data.title,
        body: data.body,
        url,
        image: data.image ?? null,
        audience: data.audience === "user" ? `@${(data.handle ?? "").replace(/^@/, "")}` : data.audience,
        target_user_id: targetUserId,
        created_by: context.userId,
      })
      .select("id")
      .single();
    if (error || !camp) throw new Error("Could not save campaign");

    const r = await sendToSubscriptions(subs, {
      title: data.title,
      body: data.body,
      url,
      image: data.image ?? null,
      campaignId: camp.id,
    });
    await db.from("push_campaigns").update(r).eq("id", camp.id);
    return r;
  });

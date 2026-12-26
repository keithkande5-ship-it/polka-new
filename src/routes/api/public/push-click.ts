import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const Body = z.object({
  id: z.string().uuid(),
});

export const Route = createFileRoute("/api/public/push-click")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("bad request", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;

        const { data: camp } = await db
          .from("push_campaigns")
          .select("id, clicks")
          .eq("id", parsed.data.id)
          .maybeSingle();

        if (!camp) return new Response("ok");

        await db
          .from("push_campaigns")
          .update({ clicks: (camp.clicks ?? 0) + 1 })
          .eq("id", camp.id);

        return new Response("ok");
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BASE = "https://polka.co.ke";
const STATIC = ["/", "/how-it-works", "/flash", "/rules", "/terms", "/privacy", "/rewards"];
const CORE_CATEGORIES = ["politics", "sports", "economy", "crypto", "weather"];

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const toSlug = (s: string) =>
  s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { data } = await supabaseAdmin
          .from("markets")
          .select("id, category, updated_at")
          .eq("is_public", true)
          .in("state", ["open", "closed", "resolved"])
          .order("updated_at", { ascending: false })
          .limit(5000);

        const categorySlugs = Array.from(
          new Set([
            ...CORE_CATEGORIES,
            ...(data ?? [])
              .map((m) => (m.category ? toSlug(m.category) : ""))
              .filter(Boolean),
          ]),
        );

        const rows = [
          ...STATIC.map((u) => `  <url><loc>${BASE}${u}</loc><changefreq>daily</changefreq></url>`),
          ...categorySlugs.map(
            (slug) => `  <url><loc>${BASE}/category/${esc(slug)}</loc><changefreq>daily</changefreq></url>`,
          ),
          ...(data ?? []).map(
            (m) =>
              `  <url><loc>${BASE}/market/${esc(encodeURIComponent(m.id))}</loc>${
                m.updated_at ? `<lastmod>${new Date(m.updated_at).toISOString()}</lastmod>` : ""
              }<changefreq>hourly</changefreq></url>`,
          ),
        ];

        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});

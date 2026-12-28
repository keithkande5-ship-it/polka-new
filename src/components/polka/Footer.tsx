import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Link, useNavigate } from "@tanstack/react-router";
import { opsTapSequence } from "@/lib/trading-rules";
import { ReportIssueDialog } from "./ReportIssue";
import { Btn3D, Logo } from "./ui";
import { useAdmin } from "@/lib/admin";
import { SITE_DOMAIN, SITE_URL } from "@/lib/site";
import { getMarket, markets, useCategories, useMarketsVersion } from "@/lib/markets";
export const disclaimer =
  "Polka is #1 and largest prediction market in Kenya and East Africa. Put your knowledge to work on politics, football, economy, and trending stories. Win and cash out directly to your M-Pesa in seconds. 18+ only. Play responsibly.";
const communityIcons: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  whatsapp: {
    label: "WhatsApp",
    color: "text-emerald-500 hover:text-emerald-400",
    icon: (
      <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24">
        <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.664-.698c.971.53 1.776.813 2.796.813 3.183 0 5.768-2.586 5.768-5.766 0-3.18-2.585-5.768-5.768-5.768zm7.419 5.766c0 4.091-3.327 7.418-7.419 7.418-1.244 0-2.457-.311-3.535-.902l-4.496 1.179 1.2-4.382c-.672-1.127-1.028-2.427-1.028-3.313 0-4.091 3.327-7.418 7.419-7.418 4.091 0 7.419 3.327 7.419 7.418z" />
      </svg>
    ),
  },
  reddit: {
    label: "Reddit",
    color: "text-orange-500 hover:text-orange-400",
    icon: (
      <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24">
        <path d="M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.702zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z" />
      </svg>
    ),
  },
  instagram: {
    label: "Instagram",
    color: "text-rose-500 hover:text-rose-400",
    icon: (
      <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  x: {
    label: "X",
    color: "text-foreground hover:text-primary",
    icon: (
      <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  support: {
    label: "Support Desk",
    color: "text-sky-500 hover:text-sky-400",
    icon: (
      <svg className="size-4 shrink-0 fill-none stroke-current stroke-2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
};

export function Footer() {
  const navigate = useNavigate();
  const taps = useRef<number[]>([]);
  const { links, notice } = useAdmin();
  const [reportOpen, setReportOpen] = useState(false);
  const categories = useCategories();
  useMarketsVersion();
  const active = markets.map((m) => getMarket(m.id) ?? m).filter((m) => (m.state ?? "open") === "open");
  const activeCategories = categories.filter((c) => c !== "All" && active.some((m) => m.category === c));
  const trending = [...active].sort((a, b) => (b.hot?.change ?? 0) - (a.hot?.change ?? 0) || b.volume - a.volume).slice(0, 8);
  return (
    <footer className="mt-12 border-t px-5 pb-32 pt-8 md:pb-28">
      <div className="mx-auto max-w-7xl">
                   <Btn3D aria-label="Polka footer logo" className="mb-4 bg-transparent shadow-none">
          <Logo />
        </Btn3D>
        {/* Support contacts stack */}
        <div className="mb-6 flex flex-col sm:flex-row flex-wrap gap-2 text-xs">
          <a
            href="https://wa.me/254741301508"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 font-medium text-emerald-500 hover:bg-emerald-500/20 transition-colors"
          >
            <svg className="size-4 shrink-0 fill-current" viewBox="0 0 24 24">
              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.598 2.664-.698c.971.53 1.776.813 2.796.813 3.183 0 5.768-2.586 5.768-5.766 0-3.18-2.585-5.768-5.768-5.768zm7.419 5.766c0 4.091-3.327 7.418-7.419 7.418-1.244 0-2.457-.311-3.535-.902l-4.496 1.179 1.2-4.382c-.672-1.127-1.028-2.427-1.028-3.313 0-4.091 3.327-7.418 7.419-7.418 4.091 0 7.419 3.327 7.419 7.418z" />
            </svg>
            Chat with us on WhatsApp
          </a>
          <a
            href="tel:+254116067033"
            className="flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 font-medium text-sky-500 hover:bg-sky-500/20 transition-colors"
          >
            <svg className="size-4 shrink-0 fill-none stroke-current stroke-2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            Call us now
          </a>
          <a
                 href="mailto:polkamrktsinfo@gmail.com"
            className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 font-medium text-rose-500 hover:bg-rose-500/20 transition-colors"
          >
            <svg className="size-4 shrink-0 fill-none stroke-current stroke-2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            Email us
          </a>
        </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 text-xs">
          <div className="space-y-3">

            <h3 className="font-bold">Markets</h3>
            <Link to="/" className="block text-muted-foreground">
              All markets
            </Link>
            <Link to="/flash" className="block text-muted-foreground">
              60s Flash
            </Link>
            <Link to="/search" className="block text-muted-foreground">
              Search
            </Link>
                   {activeCategories.map((category) => {
           const slug = category.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
           return (
             <Link key={category} to="/category/$slug" params={{ slug }} className="block text-muted-foreground hover:text-foreground">
               {category}
             </Link>
           );
         })}

          </div>
          <div className="space-y-3">
            <h3 className="font-bold">Rules &amp; Resolution</h3>
            <Link to="/rules" className="block text-muted-foreground">
              Event contract rules
            </Link>
            <p className="text-muted-foreground">Buy and hold until settlement</p>
          </div>
          <div className="space-y-3">
            <h3 className="font-bold">Terms &amp; Privacy</h3>
            <Link to="/terms" className="block text-muted-foreground">
              Terms of Service
            </Link>
            <Link to="/privacy" className="block text-muted-foreground">
              Privacy Policy
            </Link>
          </div>
          <div className="space-y-3">
            <h3 className="font-bold">Community</h3>
                       {Object.entries(communityIcons).map(([k, item]) =>
              links[k] ? (
                <a
                  key={k}
                  href={links[k]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn("flex items-center gap-2 font-medium transition-colors", item.color)}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </a>
              ) : (
                <div key={k} className="flex items-center gap-2 text-muted-foreground/60">
                  {item.icon}
                  <span className="text-[11px]">{item.label} · Unset</span>
                </div>
              ),
            )}

            <Btn3D type="button" onClick={() => setReportOpen(true)} className="h-auto justify-start bg-transparent text-left text-muted-foreground shadow-none hover:text-foreground">
              Report an issue
            </Btn3D>
          </div>
        </div>
        {trending.length > 0 && <nav aria-label="Trending market questions" className="mt-8 border-t pt-5">
          <h3 className="mb-3 text-xs font-bold">Trending markets</h3>
          <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">{trending.map((m) => <Link key={m.id} to="/market/$id" params={{ id: m.id }} className="text-xs leading-relaxed text-muted-foreground hover:text-foreground">{m.question}</Link>)}</div>
        </nav>}
        {notice && <p className="mt-8 max-w-5xl rounded-lg border bg-card p-3 text-xs">{notice}</p>}
        <p className="mt-8 max-w-5xl text-[11px] leading-relaxed text-muted-foreground">
          {disclaimer}
        </p>
        <p className="mt-4 text-[11px] text-muted-foreground">
          © {new Date().getFullYear()} Polka · <a href={SITE_URL} className="font-semibold text-foreground">{SITE_DOMAIN}</a>
        </p>
      </div>
      <ReportIssueDialog open={reportOpen} onOpenChange={setReportOpen} />
    </footer>
  );
}

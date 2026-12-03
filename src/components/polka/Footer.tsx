import { useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { opsTapSequence } from "@/lib/trading-rules";
import { ReportIssueDialog } from "./ReportIssue";
import { Btn3D, Logo } from "./ui";
import { useAdmin } from "@/lib/admin";
import { SITE_DOMAIN, SITE_URL } from "@/lib/site";
import { getMarket, markets, useCategories, useMarketsVersion } from "@/lib/markets";
export const disclaimer =
  "Polka is #1 and largest prediction market in Kenya and East Africa. Put your knowledge to work on politics, football, economy, and trending stories. Win and cash out directly to your M-Pesa in seconds. 18+ only. Play responsibly.";
const community = [
  ["whatsapp", "WhatsApp Community"],
  ["telegram", "Telegram Channel"],
  ["x", "X"],
  ["support", "Support Desk"],
] as const;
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
            href="polkamrktsinfo@gmail.com"
            className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 font-medium text-rose-500 hover:bg-rose-500/20 transition-colors"
          >
            <svg className="size-4 shrink-0 fill-none stroke-current stroke-2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            Email us
          </a>
        </div>
        <div className="grid grid-cols-2 gap-6 text-xs md:grid-cols-4">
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
            {activeCategories.map((category) => <Link key={category} to="/" search={{ category }} className="block text-muted-foreground hover:text-foreground">{category}</Link>)}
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
            {community.map(([k, label]) =>
              links[k] ? (
                <a key={k} href={links[k]} target="_blank" rel="noopener noreferrer" className="block text-muted-foreground hover:text-foreground">
                  {label}
                </a>
              ) : (
                <p key={k} className="text-muted-foreground">{label} · Not connected</p>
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

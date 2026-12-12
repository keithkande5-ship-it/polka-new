import { useState } from "react";
import { ChevronDown, ExternalLink } from "lucide-react";
import { fmtCompact } from "@/lib/markets";

interface MusicEntry {
  rank: number;
  title: string;
  artist: string;
  views: number;
  delta: string;
  coverUrl?: string;
  sourceUrl?: string;
  prob: number;
}

interface MusicParlayTableProps {
  entries: MusicEntry[];
  onSelectOutcome?: (title: string) => void;
}

export function MusicParlayTable({
  entries = [
    { rank: 1, title: "Siku Zote", artist: "Wakadinali", views: 2450000, delta: "+2", prob: 0.42 },
    { rank: 2, title: "Kunakuna", artist: "Vic West ft. Fathermoh", views: 1890000, delta: "0", prob: 0.28 },
    { rank: 3, title: "Anguka Nayo", artist: "Wadagliz", views: 1320000, delta: "-1", prob: 0.18 },
    { rank: 4, title: "Bina", artist: "Bien", views: 980000, delta: "+4", prob: 0.12 },
  ],
  onSelectOutcome,
}: MusicParlayTableProps) {
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <div className="my-4 divide-y divide-border/50 rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="bg-muted/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground flex justify-between items-center">
        <span>YouTube Music Kenya · Top Trending</span>
        <span className="text-[10px] text-primary">Live Daily Rank</span>
      </div>

      {entries.map((e) => {
        const mult = (1 / (e.prob || 0.1)).toFixed(2);
        const isOpen = expanded === e.rank;

        return (
          <div key={e.rank} className="p-3 transition-colors hover:bg-muted/20">
            <div className="flex items-center justify-between gap-2">
              {/* Rank & Thumbnail */}
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono text-sm font-bold w-5 text-muted-foreground text-center">
                  #{e.rank}
                </span>
                <div className="size-9 rounded-lg overflow-hidden bg-muted border border-border shrink-0 flex items-center justify-center font-bold text-xs text-muted-foreground">
                  {e.coverUrl ? (
                    <img src={e.coverUrl} alt={e.title} className="size-full object-cover" />
                  ) : (
                    <span>🎵</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-semibold text-xs text-foreground">{e.title}</div>
                  <div className="text-[11px] text-muted-foreground truncate">{e.artist} · {fmtCompact(e.views)} views</div>
                </div>
              </div>

              {/* Action and Dropdown Toggle */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setExpanded(isOpen ? null : e.rank)}
                  className="p-1 text-muted-foreground hover:text-foreground"
                >
                  <ChevronDown className={`size-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectOutcome?.(e.title)}
                  className="rounded-lg bg-primary px-2.5 py-1.5 text-xs font-bold text-primary-foreground shadow hover:opacity-90 tabular"
                >
                  {mult}x
                </button>
              </div>
            </div>

            {/* Expandable Details Drawer */}
            {isOpen && (
              <div className="mt-2 pt-2 border-t border-border/40 text-xs text-muted-foreground flex items-center justify-between">
                <span>Momentum: <strong className="text-foreground">{e.delta}</strong> this week</span>
                {e.sourceUrl && (
                  <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                    Watch on YouTube <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

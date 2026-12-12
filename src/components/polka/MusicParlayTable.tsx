import { useState } from "react";
import { Music2, ExternalLink, Flame, Trophy } from "lucide-react";
import { Btn3D } from "./ui";

interface TrackItem {
  id: string;
  rank: number;
  title: string;
  artist: string;
  viewsWeekly: string;
  multiplier: number;
  thumbnail: string;
  youtubeUrl: string;
}

const TRENDING_KENYA_TRACKS: TrackItem[] = [
  {
    id: "m1",
    rank: 1,
    title: "Siku Zote",
    artist: "Wakadinali",
    viewsWeekly: "1.4M views",
    multiplier: 1.35,
    thumbnail: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=120&auto=format&fit=crop&q=80",
    youtubeUrl: "https://youtube.com/@wakadinali",
  },
  {
    id: "m2",
    rank: 2,
    title: "Satisfy",
    artist: "Njerae ft. Nyashinski",
    viewsWeekly: "920K views",
    multiplier: 2.10,
    thumbnail: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=120&auto=format&fit=crop&q=80",
    youtubeUrl: "https://youtube.com/@NyashinskiOfficial",
  },
  {
    id: "m3",
    rank: 3,
    title: "Wahala",
    artist: "Bien ft. Rayvanny",
    viewsWeekly: "750K views",
    multiplier: 3.40,
    thumbnail: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=120&auto=format&fit=crop&q=80",
    youtubeUrl: "https://youtube.com/@BienAimeSol",
  },
  {
    id: "m4",
    rank: 4,
    title: "Kwame",
    artist: "Khaligraph Jones",
    viewsWeekly: "580K views",
    multiplier: 4.80,
    thumbnail: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=120&auto=format&fit=crop&q=80",
    youtubeUrl: "https://youtube.com/@KhaligraphJonesOfficial",
  },
];

export function MusicParlayTable() {
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null);

  return (
    <div className="group relative flex min-h-[155px] flex-col justify-between rounded-2xl border border-border bg-card p-3.5 transition-all hover:border-primary/50">
      <div className="flex items-start gap-2.5">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-red-500/10 text-red-500">
          <Music2 className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
            Top 100 Kenya Charts Parlay
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
            <Flame className="h-3 w-3 shrink-0 text-amber-500" />
            YouTube Kenya · #1 this Sunday
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
          <Trophy className="h-3 w-3" /> Live
        </span>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {TRENDING_KENYA_TRACKS.map((t) => (
          <div key={t.id} className="relative min-w-0">
            <Btn3D
              variant={selectedTrack === t.id ? "up" : "surface"}
              onClick={() => setSelectedTrack(t.id === selectedTrack ? null : t.id)}
              className="h-10 w-full justify-start gap-1.5 px-2 pr-7 text-left"
            >
              <span className="num grid size-5 shrink-0 place-items-center rounded bg-background/70 text-[10px]">
                {t.rank}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-semibold leading-tight">
                  {t.title}
                </span>
                <span className="block truncate text-[9px] opacity-70">{t.artist}</span>
              </span>
              <span className="num shrink-0 text-[10px]">{t.multiplier.toFixed(2)}x</span>
            </Btn3D>
            <a
              href={t.youtubeUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${t.artist} on YouTube`}
              className="absolute right-1 top-1.5 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="size-3" />
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

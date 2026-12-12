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
    <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/60 p-4 shadow-xs backdrop-blur-sm space-y-3">
      <div className="flex items-center justify-between border-b border-border/30 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-500/10 text-red-500">
            <Music2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              Top 100 Kenya Charts Parlay <Flame className="h-3.5 w-3.5 text-amber-500" />
            </h3>
            <p className="text-[11px] text-muted-foreground">
              Who will finish #1 on YouTube Kenya Music Charts this Sunday?
            </p>
          </div>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
          <Trophy className="h-3 w-3" /> Live Feed
        </span>
      </div>

      <div className="divide-y divide-border/20">
        {TRENDING_KENYA_TRACKS.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between py-2.5 hover:bg-muted/20 px-1.5 rounded-lg transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="num flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-bold text-muted-foreground">
                {t.rank}
              </span>
              <img
                src={t.thumbnail}
                alt={t.title}
                className="h-9 w-9 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold leading-tight text-foreground">
                  {t.title}
                </p>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <span className="truncate">{t.artist}</span>
                  <span>·</span>
                  <span className="num font-medium text-primary/80">{t.viewsWeekly}</span>
                  <a
                    href={t.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-foreground"
                  >
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Btn3D
                variant={selectedTrack === t.id ? "up" : "surface"}
                onClick={() => setSelectedTrack(t.id === selectedTrack ? null : t.id)}
                className="h-8 px-3 text-xs font-bold"
              >
                Bet {t.multiplier.toFixed(2)}x
              </Btn3D>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

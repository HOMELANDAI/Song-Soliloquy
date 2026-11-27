import { Link } from "react-router";
import { Network, ArrowUpRight, Disc3, User, Sliders, Tag as TagIcon } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { SectionHeading } from "../common/SectionHeading";
import type { ConnectionNode, SongAnalysis } from "../../data/types";
import type { SimilarSong } from "../../lib/normalizeSongDetail";

const ICONS: Record<ConnectionNode["type"], typeof Disc3> = {
  song: Disc3,
  artist: User,
  producer: Sliders,
  theme: TagIcon,
  reference: TagIcon,
  sample: Disc3,
  mood: TagIcon,
};

export function SimilarSongs({
  song,
}: {
  song: SongAnalysis & { similar_songs?: SimilarSong[]; legacyComparisonPoints?: string[] };
}) {
  const songNodes = song.connections.filter((c) => c.type === "song");
  // Canonical similar songs (objects) vs loose legacy comparison NOTES (strings).
  const similarSongs = Array.isArray(song.similar_songs) ? song.similar_songs : [];
  const legacyPoints = Array.isArray(song.legacyComparisonPoints)
    ? song.legacyComparisonPoints
    : [];
  return (
    <section id="similar" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Connections"
        title="Similar Songs"
        subtitle="View similar songs by theme, producer, reference, or mood."
        right={
          <Button asChild size="sm" variant="outline" className="gap-2 border-gold/25 text-parchment hover:bg-gold/10">
            <Link to={`/song/${song.id}/connections`}>
              <Network className="size-4" /> Open Connection Web
            </Link>
          </Button>
        }
      />

      {/* Canonical similar songs (song-soliloquy/v1.1). */}
      {similarSongs.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {similarSongs.map((ss, i) => (
            <Card
              key={`${ss.artist}-${ss.song}-${i}`}
              className="flex h-full flex-col gap-1 border-gold/20 bg-card/70 p-4 backdrop-blur"
            >
              <p className="font-display text-base leading-tight text-offwhite">{ss.song}</p>
              <p className="font-mono-meta text-[11px] text-gold">{ss.artist}</p>
              {ss.why_it_compares && (
                <p className="mt-2 text-sm leading-relaxed text-smoke">{ss.why_it_compares}</p>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Legacy NotebookLM comparison NOTES — never labelled "Similar Songs". */}
      {similarSongs.length === 0 && legacyPoints.length > 0 && (
        <div className="mt-6 rounded-xl border border-white/8 bg-white/[0.02] p-5">
          <p className="mb-3 font-mono-meta text-[11px] uppercase tracking-wider text-smoke/70">
            Legacy Comparison Notes
          </p>
          <ul className="list-inside list-disc space-y-1 text-sm text-smoke">
            {legacyPoints.map((p, i) => (
              <li key={`lcp-${i}`}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {song.connections.map((c) => {
          const Icon = ICONS[c.type];
          return (
            <Link key={c.id} to={`/song/${song.id}/connections`} className="group block">
              <Card className="flex h-full flex-row items-center gap-3 border-white/8 bg-card/60 p-4 backdrop-blur transition-colors group-hover:border-gold/40">
                <div className="flex size-9 items-center justify-center rounded-lg border border-gold/25 bg-gold/10 text-gold">
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-offwhite">{c.label}</p>
                  <p className="truncate font-mono-meta text-[11px] text-smoke">{c.relation}</p>
                </div>
                <ArrowUpRight className="size-4 shrink-0 text-smoke transition-colors group-hover:text-gold" />
              </Card>
            </Link>
          );
        })}
      </div>
      {songNodes.length > 0 && (
        <p className="mt-3 font-mono-meta text-[11px] text-smoke">
          {songNodes.length} related {songNodes.length === 1 ? "song" : "songs"} in the web.
        </p>
      )}
    </section>
  );
}

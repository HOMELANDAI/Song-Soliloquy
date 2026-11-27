import { useState } from "react";
import { useParams, Link } from "react-router";
import { motion } from "motion/react";
import { Disc3, User, Sliders, Tag as TagIcon, Music2, CloudFog, ArrowLeft } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "../ui/sheet";
import { SectionHeading } from "../common/SectionHeading";
import { useAnalyses } from "../../store/AnalysisStore";
import { cn } from "../ui/utils";
import type { ConnectionNode } from "../../data/types";

const TYPE_META: Record<
  ConnectionNode["type"],
  { icon: typeof Disc3; color: string; label: string }
> = {
  song: { icon: Disc3, color: "var(--ss-gold)", label: "Song" },
  artist: { icon: User, color: "var(--ss-parchment)", label: "Artist" },
  producer: { icon: Sliders, color: "#9fb4c9", label: "Producer" },
  theme: { icon: TagIcon, color: "#6fc0ac", label: "Theme" },
  reference: { icon: TagIcon, color: "var(--ss-bronze)", label: "Reference" },
  sample: { icon: Music2, color: "#e08585", label: "Sample" },
  mood: { icon: CloudFog, color: "var(--ss-smoke)", label: "Mood" },
};

export function ConnectionWeb() {
  const { id } = useParams();
  const { getBySlug } = useAnalyses();
  const song = id ? getBySlug(id) : undefined;
  const [selected, setSelected] = useState<ConnectionNode | null>(null);

  if (!song) {
    return (
      <div className="mx-auto max-w-xl px-5 py-32 text-center">
        <h1 className="font-display text-3xl text-offwhite">Song not found.</h1>
        <Link to="/library" className="mt-4 inline-block text-gold hover:underline">
          ← Back to Library
        </Link>
      </div>
    );
  }

  const nodes = song.connections;
  const W = 900;
  const H = 620;
  const cx = W / 2;
  const cy = H / 2;
  const radius = 230;

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12">
      <Link
        to={`/song/${song.id}`}
        className="mb-6 inline-flex items-center gap-2 font-mono-meta text-xs text-smoke hover:text-gold"
      >
        <ArrowLeft className="size-4" /> Back to {song.metadata.song}
      </Link>

      <SectionHeading
        eyebrow="Detective board"
        title="Connection Web"
        subtitle="How this song links to artists, producers, samples, themes, and moods. Click a node to read the connection."
      />

      <div className="mt-8 overflow-x-auto rounded-2xl border border-white/8 bg-black/40 p-4 backdrop-blur">
        <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full" style={{ minWidth: 640 }}>
          {/* edges */}
          {nodes.map((n, i) => {
            const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
            const x = cx + Math.cos(angle) * radius;
            const y = cy + Math.sin(angle) * radius;
            return (
              <line
                key={`e-${n.id}`}
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke="rgba(201,164,76,0.2)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            );
          })}

          {/* center node */}
          <g>
            <circle cx={cx} cy={cy} r={64} fill="var(--ss-card)" stroke="var(--ss-gold)" strokeWidth={2} />
            <circle cx={cx} cy={cy} r={72} fill="none" stroke="var(--ss-gold)" strokeWidth={0.5} opacity={0.4} />
            <text x={cx} y={cy - 4} textAnchor="middle" fill="var(--ss-offwhite)" fontFamily="var(--font-display)" fontSize={16}>
              {truncate(song.metadata.song, 16)}
            </text>
            <text x={cx} y={cy + 16} textAnchor="middle" fill="var(--ss-gold)" fontFamily="var(--font-mono)" fontSize={10}>
              {song.metadata.artist}
            </text>
          </g>

          {/* surrounding nodes */}
          {nodes.map((n, i) => {
            const angle = (i / nodes.length) * Math.PI * 2 - Math.PI / 2;
            const x = cx + Math.cos(angle) * radius;
            const y = cy + Math.sin(angle) * radius;
            const meta = TYPE_META[n.type];
            return (
              <motion.g
                key={n.id}
                style={{ cursor: "pointer" }}
                onClick={() => setSelected(n)}
                animate={{ x: [0, Math.sin(i) * 6, 0], y: [0, Math.cos(i) * 6, 0] }}
                transition={{ duration: 6 + (i % 4), repeat: Infinity, ease: "easeInOut" }}
              >
                <circle cx={x} cy={y} r={38} fill="var(--ss-graphite)" stroke={meta.color} strokeWidth={1.5} />
                <text
                  x={x}
                  y={y + 3}
                  textAnchor="middle"
                  fill="var(--ss-offwhite)"
                  fontFamily="var(--font-mono)"
                  fontSize={9}
                >
                  {truncate(n.label, 12)}
                </text>
                <text
                  x={x}
                  y={y + 54}
                  textAnchor="middle"
                  fill={meta.color}
                  fontFamily="var(--font-mono)"
                  fontSize={8}
                >
                  {meta.label.toUpperCase()}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>

      {/* legend */}
      <div className="mt-4 flex flex-wrap gap-3">
        {Object.values(TYPE_META).map((m) => (
          <span key={m.label} className="flex items-center gap-1.5 font-mono-meta text-[11px] text-smoke">
            <span className="size-2.5 rounded-full" style={{ background: m.color }} />
            {m.label}
          </span>
        ))}
      </div>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="border-gold/20 bg-card sm:max-w-sm">
          {selected && (
            <>
              <SheetHeader>
                <div
                  className={cn(
                    "mb-2 flex size-11 items-center justify-center rounded-lg border"
                  )}
                  style={{ borderColor: TYPE_META[selected.type].color, color: TYPE_META[selected.type].color }}
                >
                  {(() => {
                    const Icon = TYPE_META[selected.type].icon;
                    return <Icon className="size-5" />;
                  })()}
                </div>
                <SheetTitle className="font-display text-2xl text-offwhite">
                  {selected.label}
                </SheetTitle>
                <SheetDescription className="font-mono-meta text-[11px] uppercase tracking-wider text-gold">
                  {TYPE_META[selected.type].label}
                </SheetDescription>
              </SheetHeader>
              <div className="px-4">
                <p className="rounded-lg border border-white/8 bg-black/30 p-4 text-sm text-parchment">
                  {selected.relation}
                </p>
                <p className="mt-3 text-xs text-smoke">
                  This connection links "{song.metadata.song}" to {selected.label.toLowerCase()} in
                  the wider archive — useful for building comparison segments and playlists.
                </p>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

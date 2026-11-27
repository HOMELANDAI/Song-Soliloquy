import { Pin, X } from "lucide-react";
import { Card } from "../ui/card";
import { SectionHeading } from "../common/SectionHeading";
import { cn } from "../ui/utils";
import { useAnalyses } from "../../store/AnalysisStore";
import { toast } from "sonner";
import type { RawNotes as RawNotesType, SongAnalysis } from "../../data/types";

const BUCKETS = ["Intro", "Main points", "Outro", "Thumbnail ideas", "Shorts ideas"];

const NOTE_GROUPS: { key: keyof RawNotesType; title: string; tone: string }[] = [
  { key: "first_impressions", title: "First impressions", tone: "-rotate-1" },
  { key: "major_themes", title: "Major themes", tone: "rotate-1" },
  { key: "possible_title_ideas", title: "Title ideas", tone: "rotate-[0.5deg]" },
  { key: "recurring_motifs", title: "Recurring motifs", tone: "-rotate-[0.5deg]" },
  { key: "best_discussion_points", title: "Best discussion points", tone: "rotate-1" },
  { key: "strongest_quotables", title: "Strongest quotables", tone: "-rotate-1" },
  { key: "questions_the_song_raises", title: "Questions it raises", tone: "rotate-[0.5deg]" },
  { key: "possible_b_roll_ideas", title: "B-roll ideas", tone: "-rotate-[0.5deg]" },
];

export function RawNotes({ song }: { song: SongAnalysis }) {
  const { scratchpad, pinToScratchpad, removeFromScratchpad } = useAnalyses();
  const notes = song.raw_notes;

  return (
    <section id="notes" className="scroll-mt-24">
      <SectionHeading
        eyebrow="The notebook"
        title="Raw Notes"
        subtitle="Loose thoughts, video ideas, motifs, and discussion sparks."
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        {/* corkboard */}
        <div
          className="grid grid-cols-1 gap-4 rounded-2xl border border-white/8 p-5 sm:grid-cols-2"
          style={{ background: "radial-gradient(circle at 30% 20%, rgba(43,53,66,0.15), rgba(5,5,5,0.4))" }}
        >
          {NOTE_GROUPS.map((g) => {
            const items = notes[g.key] as string[];
            if (!items?.length) return null;
            return (
              <div
                key={g.key}
                className={cn(
                  "relative rounded-md border border-gold/15 bg-graphite/80 p-4 shadow-lg",
                  g.tone
                )}
              >
                <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full bg-gold shadow-[0_0_8px_var(--ss-gold)]" />
                <p className="mb-2 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
                  {g.title}
                </p>
                <ul className="space-y-1.5">
                  {items.map((it, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-parchment">
                      <button
                        onClick={() => {
                          pinToScratchpad(it, "Main points");
                          toast.success("Pinned to scratchpad");
                        }}
                        title="Pin to scratchpad"
                        className="mt-1 shrink-0 text-smoke transition-colors hover:text-gold"
                      >
                        <Pin className="size-3" />
                      </button>
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* scratchpad */}
        <Card className="gap-0 border-white/8 bg-card/70 p-5 backdrop-blur">
          <h3 className="font-display text-lg text-offwhite">Creator Scratchpad</h3>
          <p className="mt-1 text-xs text-smoke">Pin notes and bars into your video structure.</p>
          <div className="mt-4 space-y-4">
            {BUCKETS.map((bucket) => {
              const pinned = scratchpad.filter((s) => s.bucket === bucket);
              return (
                <div key={bucket}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">
                      {bucket}
                    </span>
                    <button
                      onClick={() => pinToScratchpad("New note…", bucket)}
                      className="font-mono-meta text-[10px] text-smoke hover:text-gold"
                    >
                      + add
                    </button>
                  </div>
                  <div className="min-h-[36px] space-y-1.5 rounded-md border border-dashed border-white/10 p-2">
                    {pinned.length === 0 ? (
                      <p className="px-1 text-xs text-smoke/50">Empty — pin something here.</p>
                    ) : (
                      pinned.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-start justify-between gap-2 rounded bg-black/30 px-2 py-1.5 text-xs text-parchment"
                        >
                          <span>{p.text}</span>
                          <button
                            onClick={() => removeFromScratchpad(p.id)}
                            className="shrink-0 text-smoke hover:text-blood"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </section>
  );
}

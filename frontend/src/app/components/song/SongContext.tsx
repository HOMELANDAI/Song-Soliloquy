import { UserCircle2 } from "lucide-react";
import { Card } from "../ui/card";
import { SectionHeading } from "../common/SectionHeading";
import type { SongAnalysis } from "../../data/types";

export function SongContext({ song }: { song: SongAnalysis }) {
  const m = song.metadata;
  const rows: [string, string][] = [
    ["Artist", m.artist],
    ["Song", m.song],
    ["Producer", m.producer],
    ["Project / Album", m.project],
    ["Release date", m.release_date],
    ["Featured artists", m.featured_artists.join(", ") || "—"],
    ["Track number", `#${m.track_number}`],
    ["Overall mood", m.overall_mood],
    ["Main themes", m.main_themes.join(", ")],
    ["Narrative perspective", m.narrative_perspective],
  ];

  return (
    <section id="context" className="scroll-mt-24">
      <SectionHeading eyebrow="Song context" title="The file behind the song." />
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="border-white/8 bg-card/70 p-6 backdrop-blur">
          <dl className="divide-y divide-white/5">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[140px_1fr] gap-3 py-2.5">
                <dt className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke">
                  {k}
                </dt>
                <dd className="text-sm text-offwhite">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="relative gap-0 overflow-hidden border-gold/20 bg-gradient-to-b from-card/80 to-black/50 p-6 backdrop-blur">
          <div className="mb-3 flex items-center gap-2 text-gold">
            <UserCircle2 className="size-5" />
            <h3 className="font-display text-xl text-offwhite">Narrator Profile</h3>
          </div>
          <p className="text-sm leading-relaxed text-parchment">
            {song.notebook_pack.character_narrator_profile}
          </p>
          <div className="mt-5 space-y-3 border-t border-white/8 pt-4">
            {[
              ["Who is speaking?", "An older survivor recounting a formative loss."],
              ["Emotional state", m.overall_mood],
              ["Driving conflict", m.main_themes.slice(0, 2).join(" vs. ")],
            ].map(([q, a]) => (
              <div key={q}>
                <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{q}</p>
                <p className="mt-0.5 text-sm text-smoke">{a}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </section>
  );
}

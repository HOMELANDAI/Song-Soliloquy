import { Copy, ListPlus } from "lucide-react";
import { Card } from "../ui/card";
import { SectionHeading } from "../common/SectionHeading";
import { Meter } from "../common/Meter";
import { BarTypeTag } from "../common/Tag";
import { copyText } from "../../lib/clipboard";
import { toast } from "sonner";
import { useAnalyses } from "../../store/AnalysisStore";
import type { SongAnalysis } from "../../data/types";

export function KeyBars({ song }: { song: SongAnalysis }) {
  const { pinToScratchpad } = useAnalyses();
  return (
    <section id="key-bars" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Ranked evidence"
        title="Key Bars"
        subtitle="The lines that carry the song's meaning, tension, and replay value."
      />
      <div className="mt-6 space-y-4">
        {song.key_bars.map((k, i) => (
          <Card
            key={k.id}
            className="grid gap-5 border-white/8 bg-card/60 p-5 backdrop-blur md:grid-cols-[auto_1fr_200px]"
          >
            <div className="font-display text-4xl leading-none text-gold/40">
              {String(i + 1).padStart(2, "0")}
            </div>
            <div>
              <blockquote className="font-display text-xl leading-snug text-offwhite">
                "{k.bar}"
              </blockquote>
              <p className="mt-2 text-sm text-smoke">{k.why_important}</p>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {k.classification.map((c) => (
                  <BarTypeTag key={c} type={c} />
                ))}
                <span className="font-mono-meta text-[11px] text-parchment">· {k.theme}</span>
              </div>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={() => copyText(k.bar, "Bar copied")}
                  className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 font-mono-meta text-[11px] text-smoke hover:border-gold/40 hover:text-parchment"
                >
                  <Copy className="size-3.5" /> Copy
                </button>
                <button
                  onClick={() => {
                    pinToScratchpad(k.bar, "Main points");
                    toast.success("Added to video outline");
                  }}
                  className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 font-mono-meta text-[11px] text-smoke hover:border-gold/40 hover:text-parchment"
                >
                  <ListPlus className="size-3.5" /> Add to outline
                </button>
              </div>
            </div>
            <div className="space-y-3 md:border-l md:border-white/8 md:pl-5">
              <Meter label="Discussion" value={k.discussion_value} accent="gold" />
              <Meter label="Emotional" value={k.emotional_weight} accent="blood" />
              <Meter label="Technical" value={k.technical_craft} accent="steel" />
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

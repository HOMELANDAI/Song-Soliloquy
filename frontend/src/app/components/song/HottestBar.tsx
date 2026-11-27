import { Flame, Copy, Clapperboard, ImagePlus, Quote } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "../ui/button";
import { SectionHeading } from "../common/SectionHeading";
import { WaveStrip } from "../common/WaveStrip";
import { copyText } from "../../lib/clipboard";
import { toast } from "sonner";
import { HotScore, PerfectBoxPulse } from "../common/HotScore";
import type { SongAnalysis } from "../../data/types";

export function HottestBar({ song }: { song: SongAnalysis }) {
  const h = song.hottest_bar;
  const breakdown: [string, string][] = [
    ["Surface meaning", h.surface_meaning],
    ["Hidden meaning", h.hidden_meaning],
    ["Technical craft", h.technical_craft],
    ["Viewer reaction", h.viewer_reaction_potential],
    ["YouTube value", h.youtube_discussion_value],
  ];
  return (
    <section id="hottest" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Spotlight"
        title="Hottest Bar"
        subtitle="The line with the strongest blend of wordplay, originality, emotion, delivery, and layered meaning."
      />

      <motion.div
        className="relative mt-6 overflow-hidden rounded-2xl border border-gold/40 bg-black p-8 md:p-12"
        style={{ boxShadow: "0 0 60px -20px rgba(201,164,76,0.6), inset 0 0 80px -40px rgba(122,31,31,0.5)" }}
        animate={{ boxShadow: [
          "0 0 60px -20px rgba(201,164,76,0.45), inset 0 0 80px -40px rgba(122,31,31,0.4)",
          "0 0 80px -18px rgba(201,164,76,0.7), inset 0 0 90px -35px rgba(122,31,31,0.6)",
          "0 0 60px -20px rgba(201,164,76,0.45), inset 0 0 80px -40px rgba(122,31,31,0.4)",
        ] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        <PerfectBoxPulse score={h.score} />
        <div className="pointer-events-none absolute inset-0 text-gold/[0.06]">
          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2">
            <WaveStrip seed={2} bars={120} className="h-32" />
          </div>
        </div>

        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 rounded-full border border-gold/50 bg-gold/15 px-3 py-1 font-mono-meta text-xs text-gold">
              <Flame className="size-4" /> Hottest Bar
            </span>
            <div className="text-right">
              <div className="font-display text-5xl text-gold"><HotScore score={h.score} /></div>
              <div className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke">
                Hottest score
              </div>
            </div>
          </div>

          <Quote className="mt-6 size-8 text-gold/40" />
          <blockquote className="mt-1 font-display text-3xl leading-tight text-offwhite md:text-4xl">
            {h.bar}
          </blockquote>
          <p className="mt-3 font-mono-meta text-[11px] uppercase tracking-wider text-gold/70">
            Replay this line ↺
          </p>

          <div className="mt-8 rounded-xl border border-white/8 bg-white/[0.02] p-5">
            <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Why It Wins</p>
            <p className="mt-1.5 text-sm leading-relaxed text-parchment">{h.why_it_wins}</p>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {breakdown.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-white/8 bg-black/40 p-4">
                <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{k}</p>
                <p className="mt-1 text-sm text-smoke">{v}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button size="sm" className="gap-2" onClick={() => copyText(h.bar, "Hottest bar copied")}>
              <Copy className="size-4" /> Copy Hottest Bar
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="gap-2 border-gold/30 text-parchment hover:bg-gold/10"
              onClick={() => toast.success("Video hook drafted from this bar")}
            >
              <Clapperboard className="size-4" /> Build Video Hook
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-2 text-smoke"
              onClick={() => toast.success("Added to thumbnail concepts")}
            >
              <ImagePlus className="size-4" /> Add to Thumbnail Concepts
            </Button>
          </div>
        </div>
      </motion.div>
    </section>
  );
}

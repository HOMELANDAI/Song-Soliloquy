import { Copy, FileText, Scissors, Quote } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { SectionHeading } from "../common/SectionHeading";
import { copyText } from "../../lib/clipboard";
import { toast } from "sonner";
import { toYoutubeOutline } from "../../lib/serialize";
import type { SongAnalysis } from "../../data/types";

export function YoutubeAngle({ song }: { song: SongAnalysis }) {
  const y = song.youtube_angle;
  return (
    <section id="youtube" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Control room"
        title="YouTube-Ready Angle"
        subtitle="Turn the analysis into a video concept."
      />

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="gap-0 border-gold/20 bg-gradient-to-br from-card/80 to-black/50 p-6 backdrop-blur lg:col-span-2">
          <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Best YouTube Title</p>
          <h3 className="mt-1.5 font-display text-2xl text-offwhite md:text-3xl">
            {y.best_youtube_title}
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {y.alternate_titles.map((t) => (
              <span key={t} className="rounded border border-white/10 bg-black/30 px-2.5 py-1 text-xs text-smoke">
                {t}
              </span>
            ))}
          </div>
        </Card>

        <Panel label="Hook / Opening Line" body={y.hook_opening_line} />
        <Panel label="Main Thesis" body={y.main_thesis} />

        <Card className="gap-0 border-white/8 bg-card/60 p-6 backdrop-blur lg:col-span-2">
          <p className="mb-3 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
            Three Strongest Talking Points
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {y.three_strongest_talking_points.map((p, i) => (
              <div key={i} className="rounded-lg border border-white/8 bg-black/30 p-4">
                <div className="font-display text-2xl text-gold/50">{String(i + 1).padStart(2, "0")}</div>
                <p className="mt-1 font-mono-meta text-[10px] uppercase tracking-wider text-parchment">
                  {p.kind}
                </p>
                <p className="mt-1 text-sm text-smoke">{p.text}</p>
              </div>
            ))}
          </div>
        </Card>

        <QuoteCard label="Best Quote to Open With" quote={y.best_quote_to_open_with} />
        <QuoteCard label="Best Quote to End With" quote={y.best_quote_to_end_with} />

        <Card className="gap-0 border-white/8 bg-card/60 p-6 backdrop-blur lg:col-span-2">
          <p className="mb-3 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
            Suggested Thumbnail Text
          </p>
          <div className="flex flex-wrap gap-2.5">
            {y.suggested_thumbnail_text.map((t) => (
              <button
                key={t}
                onClick={() => copyText(t, "Thumbnail text copied")}
                className="rounded-md border border-gold/30 bg-gold/5 px-4 py-2 font-display text-sm uppercase tracking-wide text-parchment transition-colors hover:bg-gold/15"
              >
                {t}
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Best Wordplay / Entendre Moment — v3.1 */}
      {(() => {
        const allDevices = song.bar_analysis.flatMap((b) =>
          (b.figurative_devices ?? []).map((d) => ({ ...d, barQuote: b.bar }))
        );
        const bestEntendre = allDevices
          .filter((d) => d.device_type === "double_entendre" || d.device_type === "triple_entendre")
          .sort((a, b) => (b.youtube_value === "high" ? 1 : 0) - (a.youtube_value === "high" ? 1 : 0))[0];
        const bestMetaphor = allDevices
          .filter((d) => d.device_type === "metaphor" || d.device_type === "extended_metaphor")
          .sort((a, b) => (b.confidence === "confirmed" ? 1 : 0) - (a.confidence === "confirmed" ? 1 : 0))[0];

        if (!bestEntendre && !bestMetaphor) return null;

        return (
          <div className="mt-4 rounded-xl border border-gold/20 bg-gold/5 p-5">
            <p className="mb-3 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
              Best Wordplay / Entendre Moment
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {bestMetaphor && (
                <div className="rounded-lg border border-parchment/20 bg-black/30 p-4">
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-parchment mb-1.5">Best Metaphor to Discuss</p>
                  <blockquote className="font-display text-sm italic text-offwhite mb-1">"{bestMetaphor.phrase}"</blockquote>
                  <p className="text-xs text-smoke">{bestMetaphor.short_explanation}</p>
                  <div className="mt-2 font-mono-meta text-[9px] text-gold/60">
                    YT Hook: "The metaphor in this line explains the whole verse."
                  </div>
                </div>
              )}
              {bestEntendre && (
                <div className="rounded-lg border border-gold/20 bg-black/30 p-4">
                  <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold mb-1.5">Best Entendre to Discuss</p>
                  <blockquote className="font-display text-sm italic text-offwhite mb-1">"{bestEntendre.phrase}"</blockquote>
                  <p className="text-xs text-smoke">{bestEntendre.short_explanation}</p>
                  <div className="mt-2 font-mono-meta text-[9px] text-gold/60">
                    YT Hook: {bestEntendre.device_type === "triple_entendre"
                      ? '"He made one phrase carry three different worlds."'
                      : '"This bar has two meanings hiding in plain sight."'}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <div className="mt-5 flex flex-wrap gap-2.5">
        <Button size="sm" className="gap-2" onClick={() => copyText(toYoutubeOutline(song), "Video outline copied")}>
          <Copy className="size-4" /> Copy Video Outline
        </Button>
        <Button size="sm" variant="outline" className="gap-2 border-gold/25 text-parchment hover:bg-gold/10" onClick={() => toast.success("Script draft generated")}>
          <FileText className="size-4" /> Generate Script Draft
        </Button>
        <Button size="sm" variant="ghost" className="gap-2 text-smoke" onClick={() => toast.success("Shorts hooks created")}>
          <Scissors className="size-4" /> Create Shorts Hooks
        </Button>
      </div>
    </section>
  );
}

function Panel({ label, body }: { label: string; body: string }) {
  return (
    <Card className="gap-0 border-white/8 bg-card/60 p-6 backdrop-blur">
      <p className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">{label}</p>
      <p className="mt-2 text-sm leading-relaxed text-offwhite">{body}</p>
    </Card>
  );
}

function QuoteCard({ label, quote }: { label: string; quote: string }) {
  return (
    <Card className="gap-0 border-white/8 bg-card/60 p-6 backdrop-blur">
      <p className="mb-2 font-mono-meta text-[10px] uppercase tracking-wider text-gold">{label}</p>
      <blockquote className="flex gap-2 font-display text-xl leading-snug text-offwhite">
        <Quote className="mt-1 size-4 shrink-0 text-gold/50" />
        {quote}
      </blockquote>
    </Card>
  );
}

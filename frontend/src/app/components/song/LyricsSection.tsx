import { useMemo, useState } from "react";
import { Flame, Copy, ScrollText } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "../ui/sheet";
import { SectionHeading } from "../common/SectionHeading";
import { BarTypeTag, Tag } from "../common/Tag";
import { Button } from "../ui/button";
import { cn } from "../ui/utils";
import { copyText } from "../../lib/clipboard";
import type { BarAnalysis, SongAnalysis } from "../../data/types";

type ViewMode = "clean" | "annotated" | "performance";

export function LyricsSection({ song }: { song: SongAnalysis }) {
  const [view, setView] = useState<ViewMode>("annotated");
  const [activeBar, setActiveBar] = useState<BarAnalysis | null>(null);

  const barMap = useMemo(() => {
    const map = new Map<string, BarAnalysis>();
    song.bar_analysis.forEach((b) => map.set(b.id, b));
    return map;
  }, [song]);

  const keyBarIds = useMemo(() => new Set(song.key_bars.map((k) => k.id)), [song]);
  const hottestText = song.hottest_bar.bar;

  return (
    <section id="lyrics" className="scroll-mt-24">
      <SectionHeading
        eyebrow="Annotated manuscript"
        title="Lyrics"
        subtitle="Click any bar to open the breakdown."
        right={
          <div className="hidden items-center gap-1 rounded-md border border-white/10 p-1 sm:flex">
            {(["clean", "annotated", "performance"] as ViewMode[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={cn(
                  "rounded px-3 py-1 font-mono-meta text-[11px] uppercase tracking-wider transition-colors",
                  view === v ? "bg-gold/15 text-gold" : "text-smoke hover:text-offwhite"
                )}
              >
                {v}
              </button>
            ))}
          </div>
        }
      />

      <div className="mt-6 rounded-2xl border border-white/8 bg-card/60 p-6 backdrop-blur md:p-8">
        {song.lyrics.map((sec, si) => (
          <div key={`${si}-${sec.section}`} className="mb-8 last:mb-0">
            <div className="mb-3 flex items-center gap-3">
              <ScrollText className="size-4 text-gold/60" />
              <span className="font-mono-meta text-[11px] uppercase tracking-[0.2em] text-gold">
                {sec.section}
              </span>
              <span className="h-px flex-1 bg-white/8" />
            </div>

            <div className={cn(view === "performance" && "space-y-2")}>
              {sec.lines.map((line) => {
                const bar = line.barId ? barMap.get(line.barId) : undefined;
                const isHottest = line.text && hottestText.includes(line.text.replace(/[,.]$/, ""));
                const isKey = bar && keyBarIds.has(bar.id);
                const types = bar?.bar_type ?? [];
                const clickable = !!bar && view !== "clean";

                return (
                  <div key={line.id} className="group relative flex items-start gap-2">
                    {/* side markers (annotated view) */}
                    {view === "annotated" && (
                      <span className="mt-2.5 flex w-1.5 shrink-0 flex-col gap-0.5">
                        {types.includes("Emotional") && (
                          <span className="h-3 w-1 rounded-full bg-blood" title="Emotional" />
                        )}
                        {types.includes("Technical") && (
                          <span className="h-3 w-1 rounded-full bg-steel" title="Technical" />
                        )}
                        {types.includes("Philosophical") && (
                          <span className="h-3 w-1 rounded-full bg-parchment" title="Philosophical" />
                        )}
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={!clickable}
                      onClick={() => bar && setActiveBar(bar)}
                      className={cn(
                        "flex-1 py-1 text-left font-display text-lg leading-relaxed transition-colors md:text-xl",
                        clickable ? "cursor-pointer hover:text-gold-bright" : "cursor-default",
                        isKey ? "text-offwhite" : "text-parchment/90",
                        view === "performance" && "rounded bg-black/20 px-3 tracking-wide"
                      )}
                    >
                      <span
                        className={cn(
                          isKey && "underline decoration-gold decoration-2 underline-offset-4",
                          bar?.references.length &&
                            view === "annotated" &&
                            "decoration-dotted decoration-smoke underline-offset-4 [text-decoration-line:underline]"
                        )}
                      >
                        {line.text}
                      </span>
                      {isHottest && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-gold/50 bg-gold/15 px-2 py-0.5 align-middle font-mono-meta text-[10px] text-gold">
                          <Flame className="size-3" /> Hottest
                        </span>
                      )}
                      {view === "performance" && bar?.tags.includes("wordplay") && (
                        <span className="ml-2 font-mono-meta text-[10px] text-steel">↺ internal rhyme</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {view === "annotated" && (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-white/8 pt-4 font-mono-meta text-[10px] text-smoke">
            <Legend color="bg-gold" label="Key bar (underline)" />
            <Legend color="bg-blood" label="Emotional" />
            <Legend color="bg-steel" label="Technical" />
            <Legend color="bg-parchment" label="Philosophical" />
            <Legend color="bg-smoke" label="Reference (dotted)" />
          </div>
        )}
      </div>

      {/* Bar breakdown side panel */}
      <Sheet open={!!activeBar} onOpenChange={(o) => !o && setActiveBar(null)}>
        <SheetContent
          side="right"
          className="w-full overflow-y-auto border-gold/20 bg-card sm:max-w-md"
        >
          {activeBar && (
            <>
              <SheetHeader>
                <SheetTitle className="font-display text-xl leading-snug text-offwhite">
                  "{activeBar.bar}"
                </SheetTitle>
                <SheetDescription className="flex flex-wrap gap-1.5 pt-2">
                  {activeBar.bar_type.map((t) => (
                    <BarTypeTag key={t} type={t} />
                  ))}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-5 px-4 pb-8">
                <PanelBlock title="Breakdown" body={activeBar.breakdown} />
                <PanelBlock title="Deeper Read" body={activeBar.deeper_read} />
                <PanelBlock title="Technical Notes" body={activeBar.technical_notes} />
                <PanelBlock title="Why It Hits" body={activeBar.why_it_hits} />

                {activeBar.references.length > 0 && (
                  <div>
                    <p className="mb-2 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
                      Related references
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeBar.references.map((r) => (
                        <Tag key={r}>{r}</Tag>
                      ))}
                    </div>
                  </div>
                )}

                <Button
                  variant="outline"
                  className="w-full gap-2 border-gold/30 text-parchment hover:bg-gold/10"
                  onClick={() => copyText(activeBar.bar, "Quote copied")}
                >
                  <Copy className="size-4" /> Copy quote
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </section>
  );
}

function PanelBlock({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="mb-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-gold">{title}</p>
      <p className="text-sm leading-relaxed text-offwhite">{body}</p>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("h-2 w-2 rounded-full", color)} /> {label}
    </span>
  );
}

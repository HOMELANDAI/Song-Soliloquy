import { useMemo, useState } from "react";
import { Search, Copy, BookmarkPlus, Youtube, BookOpen, ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible";
import { Input } from "../ui/input";
import { Card } from "../ui/card";
import { SectionHeading } from "../common/SectionHeading";
import { BarTypeTag } from "../common/Tag";
import { cn } from "../ui/utils";
import { copyText } from "../../lib/clipboard";
import { toast } from "sonner";
import { useAnalyses } from "../../store/AnalysisStore";
import { FigurativeLanguagePanel } from "./FigurativeLanguagePanel";
import type { BarAnalysis as Bar, SongAnalysis } from "../../data/types";

const FILTERS: { label: string; test: (b: Bar) => boolean }[] = [
  { label: "All",                test: () => true },
  { label: "Emotional",          test: (b) => b.bar_type.includes("Emotional") },
  { label: "Technical",          test: (b) => b.bar_type.includes("Technical") },
  { label: "Philosophical",      test: (b) => b.bar_type.includes("Philosophical") },
  { label: "Street Wisdom",      test: (b) => b.bar_type.includes("Street Wisdom") },
  { label: "References",         test: (b) => b.references.length > 0 },
  { label: "Best for YouTube",   test: (b) => (b.youtube_potential ?? 0) >= 85 },
  { label: "Strongest quotables",test: (b) => (b.quotability ?? 0) >= 88 },
  // ── Figurative language filters (v3.1) ────────────────────────────────────
  { label: "Has Metaphor",        test: (b) => (b.figurative_devices ?? []).some((d) => d.device_type === "metaphor" || d.device_type === "extended_metaphor") },
  { label: "Double Entendre",     test: (b) => (b.figurative_devices ?? []).some((d) => d.device_type === "double_entendre") },
  { label: "Triple Entendre",     test: (b) => (b.figurative_devices ?? []).some((d) => d.device_type === "triple_entendre") },
  { label: "Wordplay / Pun",      test: (b) => (b.figurative_devices ?? []).some((d) => d.device_type === "wordplay" || d.device_type === "pun" || d.device_type === "idiom_flip") },
  { label: "High YT Wordplay",    test: (b) => (b.figurative_devices ?? []).some((d) => d.youtube_value === "high") },
  { label: "Confirmed Only",      test: (b) => (b.figurative_devices ?? []).some((d) => d.confidence === "confirmed") },
  { label: "Possible Interp.",    test: (b) => (b.figurative_devices ?? []).some((d) => d.confidence === "possible") },
];

export function BarAnalysisSection({ song }: { song: SongAnalysis }) {
  const [filter, setFilter] = useState("All");
  const [query, setQuery] = useState("");

  const bars = useMemo(() => {
    const f = FILTERS.find((x) => x.label === filter)!;
    const q = query.trim().toLowerCase();
    return song.bar_analysis.filter(
      (b) =>
        f.test(b) &&
        (!q ||
          [b.bar, b.breakdown, b.deeper_read, b.technical_notes, b.why_it_hits]
            .join(" ")
            .toLowerCase()
            .includes(q))
    );
  }, [song, filter, query]);

  return (
    <section id="bars" className="scroll-mt-24">
      <SectionHeading
        eyebrow="The heart"
        title="Comprehensive Bar Analysis"
        subtitle="Literal meaning, deeper read, technical craft, and why each line matters."
      />

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              onClick={() => setFilter(f.label)}
              className={cn(
                "rounded-full border px-3 py-1 font-mono-meta text-[11px] transition-colors",
                filter === f.label
                  ? "border-gold bg-gold text-primary-foreground"
                  : "border-white/12 text-smoke hover:border-gold/40 hover:text-parchment"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative lg:w-64">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-smoke" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search within this analysis…"
            className="h-9 border-white/10 bg-white/[0.03] pl-9 text-sm text-offwhite"
          />
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {bars.map((b) => (
          <BarCard key={b.id} bar={b} />
        ))}
        {bars.length === 0 && (
          <p className="rounded-lg border border-dashed border-white/10 p-8 text-center text-sm text-smoke">
            No bars match that filter.
          </p>
        )}
      </div>
    </section>
  );
}

function BarCard({ bar }: { bar: Bar }) {
  const [open, setOpen] = useState(true);
  const { pinToScratchpad } = useAnalyses();

  return (
    <Card className="overflow-hidden border-l-2 border-l-gold border-y-white/8 border-r-white/8 bg-card/60 p-0 backdrop-blur">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <blockquote className="font-display text-xl leading-snug text-offwhite">
              "{bar.bar}"
            </blockquote>
            <CollapsibleTrigger className="mt-1 shrink-0 text-smoke transition-transform hover:text-gold data-[state=open]:rotate-180">
              <ChevronDown className="size-5" />
            </CollapsibleTrigger>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {bar.bar_type.map((t) => (
              <BarTypeTag key={t} type={t} />
            ))}
          </div>
        </div>

        <CollapsibleContent>
          <div className="grid gap-4 border-t border-white/8 p-5 md:grid-cols-2">
            <Field title="Breakdown" body={bar.breakdown} />
            <Field title="Deeper Read" body={bar.deeper_read} />
            <Field title="Technical Notes" body={bar.technical_notes} />
            <Field title="Why It Hits" body={bar.why_it_hits} />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-white/8 p-4">
            <Action icon={Copy} label="Copy" onClick={() => copyText(bar.bar, "Bar copied")} />
            <Action
              icon={BookmarkPlus}
              label="Save to Notes"
              onClick={() => {
                pinToScratchpad(bar.bar, "Main points");
                toast.success("Saved to Research Vault");
              }}
            />
            <Action
              icon={Youtube}
              label="Add to YouTube Script"
              onClick={() => {
                pinToScratchpad(bar.bar, "Main points");
                toast.success("Added to your video outline");
              }}
            />
            <Action
              icon={BookOpen}
              label="Add to NotebookLM Pack"
              onClick={() => toast.success("Added to NotebookLM pack")}
            />
          </div>
          {/* Figurative Language Panel — v3.1, only renders when devices exist */}
          {(bar.figurative_devices?.length ?? 0) > 0 && (
            <FigurativeLanguagePanel
              devices={bar.figurative_devices ?? []}
              metaphorScore={bar.metaphor_score}
              entendreScore={bar.entendre_score}
              wordplayDensity={bar.wordplay_density}
            />
          )}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

function Field({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="mb-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-gold">{title}</p>
      <p className="text-sm leading-relaxed text-smoke">{body}</p>
    </div>
  );
}

function Action({
  icon: Icon,
  label,
  onClick,
}: {
  icon: typeof Copy;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1.5 font-mono-meta text-[11px] text-smoke transition-colors hover:border-gold/40 hover:text-parchment"
    >
      <Icon className="size-3.5" /> {label}
    </button>
  );
}

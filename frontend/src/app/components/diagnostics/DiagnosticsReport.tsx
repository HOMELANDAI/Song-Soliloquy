import { useMemo, useState } from "react";
import { Download, Save, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import { cn } from "../ui/utils";
import { runTitle } from "../../lib/diagnostics/diagnosticsStore";
import type { DiagnosticsInput, DiagnosticsRun } from "../../lib/diagnostics/types";
import { LockedLyrics, type LyricsMode } from "./LockedLyrics";
import { BarUnitList, DeviceCard, DeviceGrid, ReferenceList, SelectionLists, Synthesis } from "./ReportSections";
import { RhymeMaps } from "./RhymeMaps";
import { HottestBarPanel } from "./HottestBarPanel";
import { ValidationPanel } from "./ValidationPanel";
import { Field, FamilyChip, Pill, ReportSection } from "./primitives";

const NAV = [
  ["dx-overview", "Overview"],
  ["dx-lyrics", "Lyrics"],
  ["dx-bars", "Bar by bar"],
  ["dx-devices", "Wordplay"],
  ["dx-rhyme", "Rhyme"],
  ["dx-references", "References"],
  ["dx-selections", "Key bars"],
  ["dx-hottest", "Hottest bar"],
  ["dx-synthesis", "Synthesis"],
] as const;

const MODES: { value: LyricsMode; label: string }[] = [
  { value: "devices", label: "Wordplay" },
  { value: "rhyme", label: "Rhyme" },
  { value: "selections", label: "Selections" },
];

function downloadJson(run: DiagnosticsRun) {
  // Lyrics come from the locked source, never from a second generated copy (spec §11.2).
  const payload = { evaluated_performer: run.evaluated_performer ?? null, source: run.source, diagnostics: run.diagnostics, validation: run.validation, engine_version: run.engine_version, model: run.model, completed_at: run.completed_at };
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `lyric-diagnostics-${run.source.source_id}.json` });
  a.click();
  URL.revokeObjectURL(url);
}

export function DiagnosticsReport({
  run,
  input,
  saved,
  onSave,
}: {
  run: DiagnosticsRun;
  input?: DiagnosticsInput;
  saved: boolean;
  onSave?: () => void;
}) {
  const d = run.diagnostics;
  const ctx = d.source_context;
  const couplets = d.bar_analysis.filter((unit) => unit.unit_type === "couplet");
  const couplings = d.devices.filter((device) => device.types.includes("bar_coupling"));
  const hasStructure = couplets.length > 0 || couplings.length > 0;
  const [mode, setMode] = useState<LyricsMode>("devices");
  const [selectedDevice, setSelectedDevice] = useState<string | null>(d.devices[0]?.id ?? null);
  const device = d.devices.find((x) => x.id === selectedDevice) ?? null;
  const families = useMemo(
    () => [...new Set(d.rhyme_maps.flatMap((m) => m.lines.flatMap((l) => [l.end_span?.family, ...l.internal_spans.map((s) => s.family)])).filter(Boolean) as string[])].sort(),
    [d.rhyme_maps],
  );
  const credits = [ctx.metadata.project, ctx.metadata.release_date, ctx.metadata.producer && `Prod. ${ctx.metadata.producer}`, ctx.metadata.featured_artists.length ? `feat. ${ctx.metadata.featured_artists.join(", ")}` : null, ctx.metadata.version].filter(Boolean);

  return (
    <div className="space-y-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 font-mono-meta text-[10px] uppercase tracking-[0.22em] text-gold">Lyric diagnostics · Engine V{run.diagnostics_engine_version}</div>
          <h2 className="font-display text-4xl leading-tight text-offwhite md:text-5xl">{ctx.scope === "single_line" ? "Line Evaluation" : runTitle(run, input)}</h2>
          {run.evaluated_performer && <p className="mt-2 text-sm text-parchment">Evaluated performer · {run.evaluated_performer}</p>}
          {credits.length > 0 && <p className="mt-2 text-sm text-smoke">{credits.join(" · ")}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Pill tone={d.export_status === "complete" ? "ok" : "warn"}>{d.export_status}</Pill>
            <Pill>{ctx.scope.replace(/_/g, " ")}</Pill>
            <Pill tone="warn">{ctx.source_basis.replace(/_/g, " ")}</Pill>
            <Pill title={run.source.source_id}>{run.source.total_line_count} lines locked</Pill>
            {run.model && <Pill>{run.model}</Pill>}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2 border-gold/30 text-parchment hover:bg-gold/10" onClick={() => downloadJson(run)}>
            <Download className="size-4" /> JSON
          </Button>
          {onSave && (
            <Button className="gap-2" disabled={saved} onClick={onSave}>
              {saved ? <Check className="size-4" /> : <Save className="size-4" />}
              {saved ? "Saved" : "Save reviewed result"}
            </Button>
          )}
        </div>
      </div>

      {/* Section nav */}
      <nav className="sticky top-16 z-30 -mx-1 flex gap-1 overflow-x-auto rounded-full border border-white/8 bg-black/70 p-1 backdrop-blur-xl">
        {NAV.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="whitespace-nowrap rounded-full px-3 py-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-smoke transition-colors hover:bg-white/5 hover:text-offwhite"
          >
            {label}
          </button>
        ))}
      </nav>

      <ReportSection id="dx-overview" eyebrow="Source context" title="Overview">
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-5">
            <Field label="Song synopsis">{d.song_synopsis ?? "Not available for this source."}</Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Overall mood">{ctx.overall_mood}</Field>
              <Field label="Narrator">{ctx.narrator}</Field>
              <Field label="Central tension">{ctx.central_tension}</Field>
              {ctx.themes.length > 0 && <Field label="Themes">{ctx.themes.join(" · ")}</Field>}
            </div>
          </div>
          <ValidationPanel run={run} />
        </div>
      </ReportSection>

      <ReportSection id="dx-lyrics" eyebrow="Locked source" title="Annotated lyrics">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="rounded-xl border border-white/8 bg-black/40">
            <div className="flex items-center gap-1 border-b border-white/8 p-2" role="tablist" aria-label="Annotation layer">
              {MODES.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  role="tab"
                  aria-selected={mode === m.value}
                  onClick={() => setMode(m.value)}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-mono-meta text-[10px] uppercase tracking-wider transition-colors",
                    mode === m.value ? "bg-gold/15 text-gold" : "text-smoke hover:text-offwhite",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-5">
              <LockedLyrics source={run.source} diagnostics={d} mode={mode} selectedDeviceId={selectedDevice} onSelectDevice={setSelectedDevice} />
            </div>
          </div>
          <aside className="lg:sticky lg:top-32 lg:self-start">
            {mode === "devices" &&
              (device ? (
                <DeviceCard device={device} active />
              ) : (
                <p className="text-sm text-smoke">No devices to inspect. Underlined phrases appear here when the engine establishes them.</p>
              ))}
            {mode === "rhyme" && (
              <div className="rounded-xl border border-white/8 bg-black/30 p-5">
                <div className="mb-3 font-mono-meta text-[10px] uppercase tracking-[0.22em] text-gold">Families</div>
                <div className="flex flex-wrap gap-1.5">{families.length ? families.map((f) => <FamilyChip key={f} family={f} />) : <span className="text-sm text-smoke">None mapped.</span>}</div>
                <p className="mt-4 text-xs leading-relaxed text-smoke">
                  Shaded spans are end rhymes; underlines are internal rhymes. Text-only maps are provisional — pronunciation and delivery were not heard.
                </p>
              </div>
            )}
            {mode === "selections" && (
              <ul className="space-y-2 rounded-xl border border-white/8 bg-black/30 p-5 text-sm text-smoke">
                <li><span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: "var(--ss-fx-glow)" }} />Hottest bar</li>
                <li><span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: "var(--ss-gold)" }} />Key bars</li>
                <li><span className="mr-2 inline-block size-2.5 rounded-sm bg-[#B9C7D9]" />Quotables</li>
              </ul>
            )}
          </aside>
        </div>
      </ReportSection>

      <ReportSection id="dx-bars" eyebrow="§4.1 bar anatomy" title="Bar-by-bar diagnostics" count={d.bar_analysis.length}>
        <BarUnitList units={d.bar_analysis} />
      </ReportSection>

      <ReportSection id="dx-devices" eyebrow="§4.2 wordplay & figurative language" title="Wordplay, entendres & devices" count={d.devices.length}>
        <DeviceGrid devices={d.devices} />
      </ReportSection>

      {hasStructure && run.validation.valid && (
        <ReportSection id="dx-structure" eyebrow="Sound & structure" title="Couplets and bar couplings">
          {couplets.length > 0 && <>
            <h3 className="mb-2 text-sm text-parchment">Couplets</h3>
            <BarUnitList units={couplets} />
          </>}
          {couplings.length > 0 && <>
            <h3 className="my-2 text-sm text-parchment">Bar Couplings</h3>
            <DeviceGrid devices={couplings} />
          </>}
        </ReportSection>
      )}

      <ReportSection id="dx-rhyme" eyebrow="§4.3 sound & structure" title="Rhyme map" count={d.rhyme_maps.length}>
        <RhymeMaps maps={d.rhyme_maps} />
      </ReportSection>

      <ReportSection id="dx-references" eyebrow="§4.4 references & allusions" title="Cultural references" count={d.cultural_references.length}>
        <ReferenceList references={d.cultural_references} />
      </ReportSection>

      <ReportSection id="dx-selections" eyebrow="§4.5 editorial selection" title="Key bars & quotables">
        <SelectionLists keyBars={d.key_bars} quotables={d.quotables} />
      </ReportSection>

      <ReportSection id="dx-hottest" eyebrow="§4.6 scoring rubric" title={ctx.scope === "single_line" ? "Line score" : "Hottest bar"}>
        <HottestBarPanel bar={d.hottest_bar} limitations={d.limitations} singleLine={ctx.scope === "single_line"} />
      </ReportSection>

      <ReportSection id="dx-synthesis" eyebrow="§4.7 prevailing wisdom" title="Synthesis">
        <Synthesis diagnostics={d} />
      </ReportSection>
    </div>
  );
}

export function notifySaveError(error: unknown) {
  toast.error(error instanceof Error ? error.message : "Could not save this analysis.");
}

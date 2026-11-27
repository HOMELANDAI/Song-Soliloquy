import { ExternalLink, Quote } from "lucide-react";
import { cn } from "../ui/utils";
import type { BarUnit, CulturalReference, Device, KeyBar, LyricDiagnostics, Quotable } from "../../lib/diagnostics/types";
import { AnchorQuote, ConfidencePill, Empty, Field, Pill, StatusPill } from "./primitives";

export function BarUnitList({ units }: { units: BarUnit[] }) {
  if (!units.length) return <Empty>No bar units were returned.</Empty>;
  return (
    <ol className="space-y-4">
      {units.map((u, i) => (
        <li key={i} className="rounded-xl border border-white/8 bg-black/30 p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <AnchorQuote anchors={u.anchors} />
            <Pill>{u.unit_type.replace(/_/g, " ")}</Pill>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Breakdown">{u.breakdown}</Field>
            <Field label="Deeper read">{u.deeper_read}</Field>
            <Field label="Technical notes">{u.technical_notes}</Field>
            <Field label="Why it hits">{u.why_it_hits}</Field>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DeviceCard({ device, active = false }: { device: Device; active?: boolean }) {
  return (
    <article className={cn("rounded-xl border bg-black/30 p-5 transition-colors", active ? "border-gold/50" : "border-white/8")}>
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 font-mono-meta text-[11px] font-semibold text-gold">{device.id}</span>
        {device.types.map((t) => (
          <Pill key={t} tone="gold">
            {t.replace(/_/g, " ")}
          </Pill>
        ))}
      </div>
      <AnchorQuote anchors={device.anchors} />
      <ol className="mt-4 space-y-2">
        {device.meaning_layers.map((layer, i) => (
          <li key={i} className="grid grid-cols-[1.5rem_1fr] gap-2">
            <span className="font-mono-meta text-xs text-gold">{i + 1}</span>
            <div>
              <p className="text-sm text-offwhite">{layer.meaning}</p>
              <p className="mt-0.5 text-xs text-smoke">Evidence: {layer.evidence}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4">
        <Field label="Mechanism">{device.mechanism}</Field>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <StatusPill value={device.support_status} />
        <ConfidencePill value={device.confidence} />
      </div>
    </article>
  );
}

export function DeviceGrid({ devices }: { devices: Device[] }) {
  if (!devices.length) return <Empty>No wordplay, figurative language, or entendres were established.</Empty>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {devices.map((d) => (
        <DeviceCard key={d.id} device={d} />
      ))}
    </div>
  );
}

export function ReferenceList({ references }: { references: CulturalReference[] }) {
  if (!references.length) return <Empty>No material cultural references were identified.</Empty>;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {references.map((r, i) => (
        <article key={i} className="rounded-xl border border-white/8 bg-black/30 p-5">
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-display text-lg text-offwhite">{r.entity_or_work ?? "Unidentified reference"}</span>
            <Pill>{r.category}</Pill>
            <Pill>{r.reference_type}</Pill>
          </div>
          <AnchorQuote anchors={r.anchors} />
          <div className="mt-4 space-y-3">
            <Field label="Lyric relevance">{r.lyric_relevance}</Field>
            <Field label="Context">{r.factual_context}</Field>
            <Field label="Date">{r.relevant_date}</Field>
          </div>
          {r.sources.length > 0 && (
            <ul className="mt-3 space-y-1">
              {r.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-gold hover:underline">
                    {s.title} <ExternalLink className="size-3" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-1.5">
            <StatusPill value={r.verification} />
            <ConfidencePill value={r.confidence} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function SelectionLists({ keyBars, quotables }: { keyBars: KeyBar[]; quotables: Quotable[] }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h4 className="mb-3 font-mono-meta text-[11px] uppercase tracking-[0.2em] text-smoke">Key bars · {keyBars.length}</h4>
        {keyBars.length ? (
          <ol className="space-y-3">
            {keyBars.map((k, i) => (
              <li key={i} className="rounded-xl border border-white/8 bg-black/30 p-4">
                <AnchorQuote anchors={k.anchors} />
                <p className="mt-3 text-sm leading-relaxed text-parchment/90">{k.reason}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {k.classifications.map((c) => (
                    <Pill key={c} tone="gold">
                      {c}
                    </Pill>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>No key bars selected.</Empty>
        )}
      </div>
      <div>
        <h4 className="mb-3 font-mono-meta text-[11px] uppercase tracking-[0.2em] text-smoke">Quotables · {quotables.length}</h4>
        {quotables.length ? (
          <ol className="space-y-3">
            {quotables.map((q, i) => (
              <li key={i} className="rounded-xl border border-white/8 bg-black/30 p-4">
                <AnchorQuote anchors={q.anchors} />
                <p className="mt-3 text-sm leading-relaxed text-parchment/90">{q.use_note}</p>
                <div className="mt-3">
                  <Pill tone={q.context_required ? "warn" : "ok"}>{q.context_required ? "Needs setup" : "Stands alone"}</Pill>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <Empty>No quotables selected.</Empty>
        )}
      </div>
    </div>
  );
}

export function Synthesis({ diagnostics }: { diagnostics: LyricDiagnostics }) {
  const { points_of_analysis: points, food_for_thought: food } = diagnostics;
  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <h4 className="mb-3 font-mono-meta text-[11px] uppercase tracking-[0.2em] text-smoke">Points of the analysis</h4>
        {points.length ? (
          <ul className="space-y-3">
            {points.map((p, i) => (
              <li key={i} className="grid grid-cols-[1.75rem_1fr] gap-2 text-sm leading-relaxed text-parchment/90">
                <span className="font-mono-meta text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
                {p}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No points of analysis returned.</Empty>
        )}
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-gold/30 bg-black/50 p-6">
        <Quote className="absolute right-4 top-4 size-10 text-gold/10" />
        <div className="mb-3 font-mono-meta text-[10px] uppercase tracking-[0.22em] text-gold">Food for thought</div>
        {food ? <p className="font-display text-xl leading-snug text-offwhite">{food}</p> : <p className="text-sm text-smoke">Not available for this source.</p>}
      </div>
    </div>
  );
}

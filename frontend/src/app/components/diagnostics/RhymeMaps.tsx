import type { RhymeMap, RhymeSpan } from "../../lib/diagnostics/types";
import { Empty, FamilyChip, StatusPill } from "./primitives";

function SpanCell({ span }: { span: RhymeSpan }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`${span.rhyme_type} · ${span.confidence} confidence · ${span.verification.replace(/_/g, " ")}`}>
      <FamilyChip family={span.family} />
      <span className="text-offwhite">{span.anchor.phrase}</span>
      <span className="text-[11px] text-smoke">{span.rhyme_type}</span>
    </span>
  );
}

export function RhymeMaps({ maps }: { maps: RhymeMap[] }) {
  if (!maps.length) return <Empty>No rhyme maps were returned.</Empty>;
  return (
    <div className="space-y-6">
      {maps.map((map) => (
        <div key={map.section_id} className="overflow-hidden rounded-xl border border-white/8 bg-black/30">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/8 px-5 py-3">
            <span className="font-mono-meta text-[11px] font-semibold tracking-wider text-gold">{map.section_id}</span>
            <span className="font-mono-meta text-xs tracking-[0.2em] text-parchment">{map.end_scheme}</span>
            <span className="ml-auto">
              <StatusPill value={map.verification} />
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="text-left font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
                  <th className="px-5 py-2 font-normal">Line</th>
                  <th className="px-3 py-2 font-normal">End span</th>
                  <th className="px-3 py-2 font-normal">Internal spans</th>
                </tr>
              </thead>
              <tbody>
                {map.lines.map((row) => (
                  <tr key={row.line_id} className="border-t border-white/5 align-top">
                    <td className="px-5 py-2 font-mono-meta text-[10px] text-smoke/60">{row.line_id}</td>
                    <td className="px-3 py-2">{row.end_span ? <SpanCell span={row.end_span} /> : <span className="text-smoke/50">—</span>}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        {row.internal_spans.length ? row.internal_spans.map((s, i) => <SpanCell key={i} span={s} />) : <span className="text-smoke/50">—</span>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-white/8 px-5 py-3 text-sm leading-relaxed text-parchment/90">{map.technical_effect}</p>
        </div>
      ))}
    </div>
  );
}

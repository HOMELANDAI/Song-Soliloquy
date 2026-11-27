// Creator-authored annotations: sound spans (provisional until audio verified),
// bar connections (creator-confirmed), references (fact vs. interpretation),
// and Verse Atlas zone labels. None of these write back to canonical analysis.
import { Plus, Trash2 } from 'lucide-react';
import { cn } from '../ui/utils';
import { rhymeColor } from '../../lib/poetic-piction/registry';
import { newId } from '../../lib/poetic-piction/studyFactory';
import type { ExcerptSupport } from '../../lib/poetic-piction/buildPoeticPictionSource';
import type { PoeticPictionConnection, PoeticPictionReference, PoeticPictionSoundSpan, PoeticPictionStudy } from '../../lib/poetic-piction/types';
import { EmptyLine, Field, GhostButton, inputCls, StateSelect } from './controls';
import { OccurrenceLineSelect, PhrasePicker } from './PhrasePicker';

/** Re-anchoring clears a legacy "needs-reanchoring" flag only by explicit choice. */
const NeedsAnchor = ({ on }: { on?: string }) => on === 'needs-reanchoring'
  ? <p data-needs-reanchoring className="text-[11px] text-gold">Needs re-anchoring — choose the exact occurrence.</p> : null;

const Remove = ({ onClick }: { onClick: () => void }) => (
  <button type="button" aria-label="Remove" onClick={onClick} className="text-smoke hover:text-blood"><Trash2 className="size-3.5" /></button>
);

export function SoundSpanEditor({ study, onChange }: { study: PoeticPictionStudy; onChange: (s: PoeticPictionSoundSpan[]) => void }) {
  const spans = study.soundSpans;
  const families = [...new Set(['A', 'B', 'C', ...spans.map((s) => s.family)])];
  const update = (id: string, patch: Partial<PoeticPictionSoundSpan>) => onChange(spans.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const setFamilyVerified = (fam: string, v: boolean) => onChange(spans.map((s) => (s.family === fam ? { ...s, audioVerified: v } : s)));

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-smoke">Spelling never confirms a rhyme. Groups stay <span className="font-mono-meta text-gold">PROVISIONAL</span> until you verify them against the audio.</p>
      {spans.length === 0 && <EmptyLine>No confirmed sound map yet.</EmptyLine>}
      {spans.map((s) => (
        <div key={s.id} className="space-y-2 rounded-lg border border-white/[0.08] bg-black/20 p-3">
          <div className="flex items-center gap-2">
            <div className="flex gap-1">
              {families.map((f) => (
                <button key={f} type="button" onClick={() => update(s.id, { family: f })} aria-pressed={s.family === f} className={cn('size-6 rounded font-mono-meta text-[11px] font-bold', s.family === f ? 'text-[#0B141A]' : 'border border-white/15 text-smoke')} style={s.family === f ? { background: rhymeColor(f) } : undefined}>{f}</button>
              ))}
            </div>
            <select className={cn(inputCls, 'flex-1 font-mono-meta text-[11px]')} value={s.placement ?? 'other'} onChange={(e) => update(s.id, { placement: e.target.value as PoeticPictionSoundSpan['placement'] })}>
              {['internal', 'end', 'multisyllabic', 'other'].map((p) => <option key={p}>{p}</option>)}
            </select>
            <Remove onClick={() => onChange(spans.filter((x) => x.id !== s.id))} />
          </div>
          <NeedsAnchor on={s.anchorStatus} />
          <OccurrenceLineSelect refs={study.sourceLines} lineIndex={s.anchorStatus ? undefined : s.lineIndex} line={s.line} onChange={(r) => update(s.id, { line: r.line, lineIndex: r.lineIndex, phrase: '', start: undefined, anchorStatus: undefined })} />
          <PhrasePicker line={s.line} phrase={s.phrase} start={s.start} onChange={(p, start) => update(s.id, { phrase: p, start, ...(s.lineIndex !== undefined ? { anchorStatus: undefined } : {}) })} />
        </div>
      ))}
      <GhostButton disabled={!study.sourceLines.length} onClick={() => onChange([...spans, { id: newId('snd'), line: study.sourceLines[0].line, lineIndex: study.sourceLines[0].lineIndex, phrase: '', family: 'A', placement: 'end', audioVerified: false }])}><Plus className="size-3" /> Add sound span</GhostButton>
      {spans.length > 0 && (
        <div className="space-y-1">
          <div className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Audio verification by family</div>
          {[...new Set(spans.map((s) => s.family))].sort().map((f) => {
            const v = spans.filter((s) => s.family === f).every((s) => s.audioVerified);
            return (
              <label key={f} className="flex items-center justify-between rounded-md border border-white/[0.06] px-2.5 py-1.5 text-[12px]">
                <span className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded font-mono-meta text-[10px] font-bold text-[#0B141A]" style={{ background: rhymeColor(f) }}>{f}</span>{v ? <span className="text-emerald-400">Audio verified</span> : <span className="text-gold">Provisional</span>}</span>
                <input type="checkbox" checked={v} onChange={(e) => setFamilyVerified(f, e.target.checked)} className="accent-[#40C4EA]" aria-label={`Audio verified family ${f}`} />
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

const CONN_TYPES: PoeticPictionConnection['type'][] = ['setup-payoff', 'continuation', 'contrast', 'callback'];

export function ConnectionEditor({ study, onChange }: { study: PoeticPictionStudy; onChange: (c: PoeticPictionConnection[]) => void }) {
  const list = study.connections;
  const update = (id: string, patch: Partial<PoeticPictionConnection>) => onChange(list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-smoke">Rhyme or a shared tag is not a connection. Only <span className="font-mono-meta text-gold">accepted</span> connections render as confirmed.</p>
      {list.length === 0 && <EmptyLine>No creator-confirmed bar connections yet.</EmptyLine>}
      {list.map((c) => (
        <div key={c.id} className="space-y-2 rounded-lg border border-white/[0.08] bg-black/20 p-3">
          <div className="flex items-center gap-2">
            <select className={cn(inputCls, 'font-mono-meta text-[11px]')} value={c.type} onChange={(e) => update(c.id, { type: e.target.value as PoeticPictionConnection['type'] })}>
              {CONN_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
            <div className="w-32 shrink-0"><StateSelect value={c.state} onChange={(s) => update(c.id, { state: s })} /></div>
            <Remove onClick={() => onChange(list.filter((x) => x.id !== c.id))} />
          </div>
          <NeedsAnchor on={c.anchorStatus} />
          <Field label="From"><OccurrenceLineSelect label="From" refs={study.sourceLines} lineIndex={c.anchorStatus ? undefined : c.fromIndex} line={c.fromLine} onChange={(r) => update(c.id, { fromLine: r.line, fromIndex: r.lineIndex, anchorStatus: c.toIndex !== undefined ? undefined : c.anchorStatus })} /></Field>
          <Field label="To"><OccurrenceLineSelect label="To" refs={study.sourceLines} lineIndex={c.anchorStatus ? undefined : c.toIndex} line={c.toLine} onChange={(r) => update(c.id, { toLine: r.line, toIndex: r.lineIndex, anchorStatus: c.fromIndex !== undefined ? undefined : c.anchorStatus })} /></Field>
          <Field label="Explanation"><textarea rows={2} className={inputCls} value={c.explanation} onChange={(e) => update(c.id, { explanation: e.target.value })} /></Field>
        </div>
      ))}
      <GhostButton disabled={study.exactExcerpt.length < 2} onClick={() => onChange([...list, { id: newId('con'), type: 'setup-payoff', fromLine: study.sourceLines[0].line, fromIndex: study.sourceLines[0].lineIndex, toLine: study.sourceLines[study.sourceLines.length - 1].line, toIndex: study.sourceLines[study.sourceLines.length - 1].lineIndex, explanation: '', state: 'candidate' }])}><Plus className="size-3" /> Add connection</GhostButton>
    </div>
  );
}

export function ReferenceEditor({ study, support, onChange }: { study: PoeticPictionStudy; support: ExcerptSupport; onChange: (r: PoeticPictionReference[]) => void }) {
  const list = study.references;
  const update = (id: string, patch: Partial<PoeticPictionReference>) => onChange(list.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = (label = '', context = '') => onChange([...list, { id: newId('ref'), phrase: '', line: study.sourceLines[0].line, lineIndex: study.sourceLines[0].lineIndex, label, context, verified: false, interpretation: '' }]);
  return (
    <div className="space-y-3">
      {support.referenceStrings.length > 0 && (
        <div>
          <div className="mb-1 font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Stored analysis wording</div>
          <div className="flex flex-wrap gap-1.5">
            {support.referenceStrings.map((r, i) => (
              <button key={i} type="button" onClick={() => add(r.reference, r.reference)} className="rounded border border-white/12 px-2 py-0.5 text-[11px] text-parchment hover:border-gold/40" title="Use as unverified starting point">+ {r.reference}</button>
            ))}
          </div>
        </div>
      )}
      {list.length === 0 && <EmptyLine>No verified reference context attached yet.</EmptyLine>}
      {list.map((r) => (
        <div key={r.id} className="space-y-2 rounded-lg border border-white/[0.08] bg-black/20 p-3">
          <div className="flex items-center gap-2">
            <input className={inputCls} value={r.label} onChange={(e) => update(r.id, { label: e.target.value })} placeholder="Reference label" />
            <Remove onClick={() => onChange(list.filter((x) => x.id !== r.id))} />
          </div>
          <NeedsAnchor on={r.anchorStatus} />
          <OccurrenceLineSelect refs={study.sourceLines} lineIndex={r.anchorStatus ? undefined : r.lineIndex} line={r.line} onChange={(x) => update(r.id, { line: x.line, lineIndex: x.lineIndex, phrase: '', start: undefined, anchorStatus: undefined })} />
          <PhrasePicker line={r.line} phrase={r.phrase} start={r.start} onChange={(p, start) => update(r.id, { phrase: p, start, ...(r.lineIndex !== undefined ? { anchorStatus: undefined } : {}) })} />
          <Field label="Factual context"><textarea rows={2} className={inputCls} value={r.context} onChange={(e) => update(r.id, { context: e.target.value })} /></Field>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <Field label="Source note"><input className={inputCls} value={r.sourceNote ?? ''} onChange={(e) => update(r.id, { sourceNote: e.target.value })} placeholder="Where the fact is documented" /></Field>
            <label className="flex items-center gap-1.5 pb-1.5 font-mono-meta text-[10px] uppercase text-smoke"><input type="checkbox" checked={r.verified} onChange={(e) => update(r.id, { verified: e.target.checked })} className="accent-[#D8E0E5]" /> Verified</label>
          </div>
          <Field label="Interpretive connection"><textarea rows={2} className={inputCls} value={r.interpretation ?? ''} onChange={(e) => update(r.id, { interpretation: e.target.value })} /></Field>
        </div>
      ))}
      <GhostButton disabled={!study.sourceLines.length} onClick={() => add()}><Plus className="size-3" /> Add reference</GhostButton>
    </div>
  );
}

export function ZoneEditor({ study, onChange }: { study: PoeticPictionStudy; onChange: (z: NonNullable<PoeticPictionStudy['zones']>) => void }) {
  const zones = study.zones ?? [];
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-smoke">Editorial zone labels sit in the margin, outside the quotation.</p>
      {zones.map((z) => (
        <div key={z.id} className="flex gap-2">
          <select className={cn(inputCls, 'w-24')} value={z.lineIndex} onChange={(e) => onChange(zones.map((x) => (x.id === z.id ? { ...x, lineIndex: Number(e.target.value) } : x)))}>
            {study.sourceLines.map((l) => <option key={l.lineIndex} value={l.lineIndex}>Line {l.lineIndex + 1}</option>)}
          </select>
          <input className={inputCls} value={z.label} onChange={(e) => onChange(zones.map((x) => (x.id === z.id ? { ...x, label: e.target.value } : x)))} placeholder="Zone label" />
          <Remove onClick={() => onChange(zones.filter((x) => x.id !== z.id))} />
        </div>
      ))}
      <GhostButton disabled={!study.sourceLines.length} onClick={() => onChange([...zones, { id: newId('zone'), lineIndex: study.sourceLines[0].lineIndex, label: '' }])}><Plus className="size-3" /> Add zone</GhostButton>
    </div>
  );
}

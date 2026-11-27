// Manual Meaning Layers candidates. The creator pins an exact occurrence in a
// canonical line, proposes 2–3 readings, and reviews before acceptance.
// Nothing here writes to analysis.entendres or the song record.
import { useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { cn } from '../ui/utils';
import {
  candidateLevel, createCandidate, editCandidate, hasCurrentReview, occurrencesInLine,
  reanchorCandidate, reviewCandidate, setCandidateState, validateCandidate,
} from '../../lib/poetic-piction/entendreCandidates';
import { sourceSnapshot } from '../../lib/poetic-piction/occurrence';
import type { PoeticPictionEntendreCandidate, PoeticPictionStudy } from '../../lib/poetic-piction/types';
import { EmptyLine, Field, GhostButton, inputCls, Seg } from './controls';

/** Click a word, shift-click to extend. Stores the exact character offset. */
function OccurrencePicker({ line, start, phrase, onChange }: { line: string; start: number; phrase: string; onChange: (o: { start: number; phrase: string }) => void }) {
  const tokens = [...line.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index!, end: m.index! + m[0].length }));
  const [anchor, setAnchor] = useState<number | null>(null);
  const end = start + phrase.length;
  const exact = !!phrase && line.slice(start, end) === phrase;
  const occ = occurrencesInLine(line, phrase);
  const pick = (i: number, extend: boolean) => {
    if (extend && anchor !== null) {
      const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)];
      onChange({ start: tokens[a].start, phrase: line.slice(tokens[a].start, tokens[b].end) });
    } else {
      setAnchor(i);
      onChange({ start: tokens[i].start, phrase: tokens[i].text });
    }
  };
  return (
    <div>
      <p className="flex flex-wrap gap-x-1 gap-y-1 font-display text-[15px] leading-relaxed text-offwhite">
        {tokens.map((t, i) => (
          <button key={i} type="button" onClick={(e) => pick(i, e.shiftKey)} className={cn('rounded px-0.5 transition-colors', phrase && t.start >= start && t.end <= end ? 'bg-[#B89CF4]/25 text-[#d9ccfb]' : 'hover:bg-white/10')}>{t.text}</button>
        ))}
      </p>
      <p className="mt-1 font-mono-meta text-[10px] text-smoke">
        Click a word · shift-click to extend ·{' '}
        {phrase ? (
          <span className={exact ? 'text-emerald-400' : 'text-blood'}>
            {exact ? `✓ exact occurrence${occ.length > 1 ? ` ${occ.indexOf(start) + 1} of ${occ.length}` : ''} at char ${start}` : '✗ not an exact occurrence'}
          </span>
        ) : 'no phrase'}
      </p>
    </div>
  );
}

function CandidateCard({ c, study, song, onChange, onRemove }: {
  c: PoeticPictionEntendreCandidate; study: PoeticPictionStudy; song: any;
  onChange: (c: PoeticPictionEntendreCandidate) => void; onRemove: () => void;
}) {
  const [blocked, setBlocked] = useState<string | null>(null);
  const edit = (p: Partial<PoeticPictionEntendreCandidate>) => { setBlocked(null); onChange(editCandidate(c, p)); };
  const issues = validateCandidate(c, song, study.sourceLines);
  const needsAnchor = c.anchorStatus === 'needs-reanchoring';
  const reviewed = hasCurrentReview(c);
  const voided = !c.review && !!c.reviewVoidedAt;
  const lvl = candidateLevel(c);
  const setState = (state: PoeticPictionEntendreCandidate['state']) => {
    const r = setCandidateState(c, state, song, study.sourceLines);
    setBlocked(r.blocked ?? null);
    if (!r.blocked) onChange(r.candidate);
  };

  return (
    <div data-candidate-editor={c.id} className="space-y-3 rounded-lg border border-[#B89CF4]/25 bg-black/20 p-3">
      <div className="flex items-center gap-2">
        <span className={cn('rounded px-1.5 py-0.5 font-mono-meta text-[10px] font-bold uppercase', c.state === 'accepted' ? 'bg-[#B89CF4] text-[#0B141A]' : 'border border-dashed border-[#B89CF4] text-[#B89CF4]')}>E{lvl}{c.state === 'accepted' ? '' : '?'}</span>
        <span className="flex-1 truncate font-mono-meta text-[10px] uppercase tracking-wider text-gold">{c.state} · creator proposal</span>
        <button type="button" aria-label="Remove candidate" onClick={onRemove} className="text-smoke hover:text-blood"><Trash2 className="size-3.5" /></button>
      </div>

      {needsAnchor && (
        <p role="status" data-needs-reanchoring className="rounded-md border border-dashed border-gold/50 bg-gold/[0.06] px-2.5 py-2 text-[11px] leading-snug text-gold">
          Needs re-anchoring — this older candidate names text that occurs more than once. Pick the exact line and phrase below; it stays unrendered and cannot be accepted until you do.
        </p>
      )}
      <Field label="Exact lyric line (occurrence)">
        <select className={inputCls} value={needsAnchor ? '' : c.lineIndex} onChange={(e) => {
          const ref = study.sourceLines.find((r) => r.lineIndex === Number(e.target.value));
          if (ref) { setBlocked(null); onChange(reanchorCandidate(c, ref, 0, '', sourceSnapshot(song))); }
        }}>
          {needsAnchor && <option value="" disabled>Choose an occurrence…</option>}
          {study.sourceLines.map((r, i) => <option key={r.lineIndex} value={r.lineIndex}>{i + 1}. [{r.section || 'Untitled'}{(r.sectionOccurrence ?? 0) > 0 ? ` #${(r.sectionOccurrence ?? 0) + 1}` : ''} · L{(r.lineInSection ?? 0) + 1}] {r.line}</option>)}
        </select>
      </Field>
      <OccurrencePicker line={c.line} start={c.start} phrase={c.phrase} onChange={(o) => {
        const ref = study.sourceLines.find((r) => r.lineIndex === c.lineIndex && r.line === c.line);
        if (needsAnchor && ref) { setBlocked(null); onChange(reanchorCandidate(c, ref, o.start, o.phrase, sourceSnapshot(song))); }
        else edit({ ...o, end: o.start + o.phrase.length });
      }} />

      <Seg value={c.type} onChange={(type) => edit({ type })} options={[{ id: 'double_entendre', label: 'E2 · double' }, { id: 'triple_entendre', label: 'E3 · triple' }]} />

      {c.meanings.map((m, i) => (
        <div key={i} className="space-y-1.5 border-l-2 border-[#B89CF4]/40 pl-2.5">
          <Field label={`Reading ${i + 1}${i === 0 ? ' · surface' : ''}`}>
            <input className={inputCls} value={m.meaning} onChange={(e) => edit({ meanings: c.meanings.map((x, j) => (j === i ? { ...x, meaning: e.target.value } : x)) })} />
          </Field>
          <Field label={`Evidence for reading ${i + 1} (required to accept)`}>
            <input className={inputCls} value={m.evidence} onChange={(e) => edit({ meanings: c.meanings.map((x, j) => (j === i ? { ...x, evidence: e.target.value } : x)) })} />
          </Field>
        </div>
      ))}

      <div role="group" aria-labelledby={`${c.id}-conf`}>
        <span id={`${c.id}-conf`} className="mb-1 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Confidence — how sure you are, not an approval</span>
        <Seg value={c.confidence} onChange={(confidence) => edit({ confidence })} options={[{ id: 'high', label: 'High' }, { id: 'medium', label: 'Medium' }, { id: 'low', label: 'Low' }]} />
      </div>

      {issues.length > 0 && (
        <ul className="space-y-0.5 text-[11px] leading-snug text-[#f19a9a]">{issues.map((i, k) => <li key={k}>✗ {i.message}</li>)}</ul>
      )}

      <div className="space-y-2 rounded-md border border-white/[0.08] bg-black/25 p-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className={cn('flex items-center gap-1.5', reviewed ? 'text-emerald-400' : 'text-smoke')}>
            {reviewed ? <><CheckCircle2 className="size-3.5" /> Reviewed {new Date(c.review!.reviewedAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</> : voided ? 'Prior review voided by edit' : 'Not reviewed'}
          </span>
          <GhostButton disabled={reviewed || issues.length > 0} onClick={() => { setBlocked(null); onChange(reviewCandidate(c)); }} title={issues.length ? 'Fix the issues above first' : undefined}><ShieldCheck className="size-3" /> Mark reviewed</GhostButton>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {(['candidate', 'unresolved', 'accepted', 'rejected'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={c.state === s} onClick={() => setState(s)} className={cn('rounded-md border py-1.5 font-mono-meta text-[10px] uppercase tracking-wider transition-colors', c.state === s ? 'border-gold/60 bg-gold/10 text-gold' : 'border-white/10 text-smoke hover:text-parchment')}>{s}</button>
          ))}
        </div>
        {blocked && <p role="alert" className="text-[11px] text-[#f19a9a]">Not accepted — {blocked}</p>}
      </div>
    </div>
  );
}

export function CandidateEditor({ study, song, onChange }: { study: PoeticPictionStudy; song: any; onChange: (c: PoeticPictionEntendreCandidate[]) => void }) {
  const list = study.entendreCandidates ?? [];
  const first = study.sourceLines[0];
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-smoke">Propose a reading the stored analysis doesn't contain. Candidates stay drafts until reviewed and accepted, and are never written back to the song.</p>
      {list.length === 0 && <EmptyLine>No Meaning Layers candidates yet.</EmptyLine>}
      {list.map((c) => (
        <CandidateCard key={c.id} c={c} study={study} song={song} onChange={(n) => onChange(list.map((x) => (x.id === c.id ? n : x)))} onRemove={() => onChange(list.filter((x) => x.id !== c.id))} />
      ))}
      <GhostButton disabled={!first} title={first ? undefined : 'Select a source excerpt first'} onClick={() => first && onChange([...list, createCandidate({ ...first, start: 0, phrase: '' }, sourceSnapshot(song))])}>
        <Plus className="size-3" /> Add candidate
      </GhostButton>
      {!first && <p className="text-[11px] text-smoke">Select a source excerpt to anchor a candidate.</p>}
    </div>
  );
}

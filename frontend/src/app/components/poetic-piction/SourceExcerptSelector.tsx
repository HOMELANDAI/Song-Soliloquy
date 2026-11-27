// Select an excerpt from canonical lyric lines only — no freeform lyric editing.
import { useMemo, useState } from 'react';
import { cn } from '../ui/utils';
import { getFormat, scopeLabel } from '../../lib/poetic-piction/registry';
import type { ExcerptSupport } from '../../lib/poetic-piction/buildPoeticPictionSource';
import type { OccurrencePin, PoeticPictionScopeId, PoeticPictionStudy, SourceLineRef } from '../../lib/poetic-piction/types';
import { phraseOccurrences, resolveOccurrence } from '../../lib/poetic-piction/occurrence';

/**
 * A stored detection names its line by text. When that text (or the phrase within
 * it) repeats inside the excerpt, the creator must choose the occurrence — no
 * first-match default. Unique detections need no choice and show nothing.
 */
function DetectionOccurrence({ k, line, phrase, study, onPin }: { k: string; line: string; phrase: string; study: PoeticPictionStudy; onPin: (key: string, pin: OccurrencePin) => void }) {
  const opts = study.sourceLines.filter((r) => r.line === line).flatMap((r, li) => phraseOccurrences(r.line, phrase).map((start, pi) => ({ r, start, li, pi })));
  if (opts.length < 2) return null;
  const pin = study.detectionOccurrences?.[k];
  const ok = resolveOccurrence(study.sourceLines, { line, phrase, ...pin }).ok;
  return (
    <select aria-label={`Occurrence for “${phrase}”`} data-needs-reanchoring={ok ? undefined : ''} className={cn(inputCls, 'mt-1 py-1 text-[11px]', !ok && 'border-gold/60 text-gold')} value={ok && pin ? `${pin.lineIndex}:${pin.start}` : ''} onChange={(e) => { const [li, st] = e.target.value.split(':').map(Number); onPin(k, { lineIndex: li, start: st }); }}>
      <option value="" disabled>Needs re-anchoring — choose occurrence…</option>
      {opts.map((o) => <option key={`${o.r.lineIndex}:${o.start}`} value={`${o.r.lineIndex}:${o.start}`}>Line {o.r.lineIndex + 1} ({o.r.section || 'Untitled'}{(o.r.sectionOccurrence ?? 0) > 0 ? ` #${(o.r.sectionOccurrence ?? 0) + 1}` : ''}) · copy {o.pi + 1} at char {o.start}</option>)}
    </select>
  );
}
import { deviceLabel, entendreBadge } from './board/boardModel';
import { EmptyLine, inputCls, Seg } from './controls';

export function SourceExcerptSelector({
  lines,
  study,
  support,
  onSelect,
  onScope,
  onToggleKey,
  onPinDetection,
}: {
  lines: SourceLineRef[];
  study: PoeticPictionStudy;
  support: ExcerptSupport;
  onSelect: (refs: SourceLineRef[]) => void;
  onScope: (scope: PoeticPictionScopeId) => void;
  onToggleKey: (kind: 'fig' | 'ent', key: string) => void;
  onPinDetection: (key: string, pin: OccurrencePin) => void;
}) {
  const sections = useMemo(() => [...new Set(lines.map((l) => l.section))], [lines]);
  const [section, setSection] = useState<string>('__all');
  const [anchor, setAnchor] = useState<number | null>(null);
  const format = getFormat(study.formatId)!;
  const selected = new Set(study.sourceLines.map((l) => l.lineIndex));
  const shown = section === '__all' ? lines : lines.filter((l) => l.section === section);
  const multi = study.scopeId === 'passage' || study.scopeId === 'verse';

  const click = (ref: SourceLineRef, e: React.MouseEvent) => {
    if (study.scopeId === 'single-bar') return onSelect([ref]);
    if (study.scopeId === 'couplet' && !e.shiftKey) {
      const next = lines[ref.lineIndex + 1];
      setAnchor(ref.lineIndex);
      return onSelect(next ? [ref, next] : [ref]);
    }
    if (e.shiftKey && anchor !== null) {
      const [a, b] = [Math.min(anchor, ref.lineIndex), Math.max(anchor, ref.lineIndex)];
      return onSelect(lines.slice(a, b + 1));
    }
    if (multi && (e.metaKey || e.ctrlKey)) {
      const set = new Set(selected);
      set.has(ref.lineIndex) ? set.delete(ref.lineIndex) : set.add(ref.lineIndex);
      return onSelect(lines.filter((l) => set.has(l.lineIndex)));
    }
    setAnchor(ref.lineIndex);
    onSelect([ref]);
  };

  const counts: Array<[string, number | string]> = [
    ['Figurative devices', support.figurative.length],
    ['Entendres', support.entendres.length],
    ['Bar analyses', support.bars.length],
    ['Key-bar matches', support.keyBars.length],
    ['Hottest-bar match', support.hottest ? 'Yes' : 'No'],
    ['Reference strings', support.referenceStrings.length],
  ];
  const needsUnsupported = study.exactExcerpt.length > 0 && format.primary_layers.some((l) =>
    (l === 'figurative-language' && support.figurative.length === 0) || (l === 'entendres' && support.entendres.length === 0)
  );

  return (
    <div className="space-y-3">
      <Seg value={study.scopeId} onChange={onScope} options={format.allowed_scopes.map((s) => ({ id: s, label: scopeLabel(s) }))} />
      <div className="flex gap-2">
        <select value={section} onChange={(e) => setSection(e.target.value)} className={inputCls} aria-label="Section">
          <option value="__all">All sections</option>
          {sections.map((s) => <option key={s} value={s}>{s || 'Untitled section'}</option>)}
        </select>
        {multi && section !== '__all' && (
          <button type="button" onClick={() => onSelect(lines.filter((l) => l.section === section))} className="shrink-0 rounded-md border border-white/12 px-2.5 font-mono-meta text-[10px] uppercase tracking-wider text-smoke hover:border-gold/40 hover:text-gold">Whole section</button>
        )}
      </div>
      <p className="font-mono-meta text-[10px] text-smoke/80">
        {study.scopeId === 'single-bar' ? 'Click one line.' : study.scopeId === 'couplet' ? 'Click a line to take it with the next · shift-click for a custom pair.' : 'Click, then shift-click a range · ⌘/ctrl-click to add or skip lines.'}
      </p>
      <ol className="max-h-72 space-y-px overflow-y-auto rounded-lg border border-white/[0.06] bg-black/25 p-1 [scrollbar-width:thin]">
        {shown.map((l, i) => (
          <li key={l.lineIndex}>
            {(i === 0 || shown[i - 1].section !== l.section) && <div className="px-2 pb-1 pt-2 font-mono-meta text-[10px] uppercase tracking-[0.18em] text-gold/70">{l.section}</div>}
            <button type="button" onClick={(e) => click(l, e)} className={cn('flex w-full gap-2 rounded px-2 py-1 text-left text-[13px] leading-snug transition-colors', selected.has(l.lineIndex) ? 'bg-gold/[0.12] text-offwhite' : 'text-parchment/80 hover:bg-white/[0.04]')}>
              <span className="w-6 shrink-0 text-right font-mono-meta text-[10px] text-smoke/60">{l.lineIndex + 1}</span>
              <span>{l.line}</span>
            </button>
          </li>
        ))}
      </ol>

      <div>
        <div className="mb-1 flex justify-between font-mono-meta text-[10px] uppercase tracking-wider text-smoke">
          <span>Exact excerpt · {scopeLabel(study.scopeId)}</span><span>{study.exactExcerpt.length} line{study.exactExcerpt.length === 1 ? '' : 's'}</span>
        </div>
        {study.exactExcerpt.length ? (
          <blockquote className="border-l-2 border-gold/50 pl-3 font-display text-sm leading-relaxed text-offwhite">
            {study.sourceLines.map((r) => <p key={r.lineIndex} data-excerpt-line={r.lineIndex}><span className="mr-2 font-mono-meta text-[10px] text-smoke/70">{r.lineIndex + 1}</span>{r.line}</p>)}
          </blockquote>
        ) : <EmptyLine>No lines selected.</EmptyLine>}
      </div>

      <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
        {counts.map(([k, v]) => (
          <div key={k} className="flex justify-between border-b border-white/[0.05] py-1 text-[11px]">
            <dt className="text-smoke">{k}</dt><dd className="font-mono-meta text-offwhite">{v}</dd>
          </div>
        ))}
      </dl>
      {needsUnsupported && <EmptyLine>No supported detection stored for this excerpt.</EmptyLine>}

      {(support.figurative.length > 0 || support.entendres.length > 0) && (
        <div className="space-y-1.5">
          <div className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke">Attach stored detections</div>
          {support.figurative.map((f) => (
            <label key={f.key} className="flex cursor-pointer items-start gap-2 rounded-md px-1 py-1 text-[12px] hover:bg-white/[0.03]">
              <input type="checkbox" className="mt-0.5 accent-[#E9B85D]" checked={study.selectedFigurativeKeys.includes(f.key)} onChange={() => onToggleKey('fig', f.key)} />
              <span className="min-w-0 flex-1"><span className="font-mono-meta text-[10px] uppercase text-[#E9B85D]">{deviceLabel(f.type)}</span> <span className="text-offwhite">“{f.phrase}”</span>
                {study.selectedFigurativeKeys.includes(f.key) && <DetectionOccurrence k={f.key} line={f.line} phrase={f.phrase} study={study} onPin={onPinDetection} />}</span>
            </label>
          ))}
          {support.entendres.map((e) => (
            <label key={e.key} className="flex cursor-pointer items-start gap-2 rounded-md px-1 py-1 text-[12px] hover:bg-white/[0.03]">
              <input type="checkbox" className="mt-0.5 accent-[#B89CF4]" checked={study.selectedEntendreKeys.includes(e.key)} onChange={() => onToggleKey('ent', e.key)} />
              <span className="min-w-0 flex-1"><span className="font-mono-meta text-[10px] uppercase text-[#B89CF4]">{entendreBadge(e.type)}</span> <span className="text-offwhite">“{e.phrase}”</span> <span className="text-smoke">· {e.confidence}</span>
                {study.selectedEntendreKeys.includes(e.key) && <DetectionOccurrence k={e.key} line={e.line} phrase={e.phrase} study={study} onPin={onPinDetection} />}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

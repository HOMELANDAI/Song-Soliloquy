// Pick an exact phrase OCCURRENCE from a canonical line by clicking words
// (shift-click to extend). Stores the UTF-16 start, so the second copy of a
// repeated phrase stays the second copy — exact by construction.
import { useState } from 'react';
import { cn } from '../ui/utils';
import { phraseOccurrences } from '../../lib/poetic-piction/occurrence';
import type { SourceLineRef } from '../../lib/poetic-piction/types';
import { inputCls } from './controls';

export function occurrenceLabel(r: SourceLineRef, i: number) {
  const sec = `${r.section || 'Untitled'}${(r.sectionOccurrence ?? 0) > 0 ? ` #${(r.sectionOccurrence ?? 0) + 1}` : ''}`;
  return `${i + 1}. [${sec} · L${(r.lineInSection ?? 0) + 1}] ${r.line}`;
}

/** Choose one excerpt line by canonical lineIndex (never by its text). */
export function OccurrenceLineSelect({ refs, lineIndex, line, onChange, label = 'Exact lyric line' }: {
  refs: SourceLineRef[]; lineIndex?: number; line: string; onChange: (ref: SourceLineRef) => void; label?: string;
}) {
  // Legacy text-only value: preselect only when exactly one occurrence matches.
  const copies = refs.filter((r) => r.line === line);
  const value = lineIndex ?? (copies.length === 1 ? copies[0].lineIndex : '');
  return (
    <select aria-label={label} className={inputCls} value={value} onChange={(e) => { const r = refs.find((x) => x.lineIndex === Number(e.target.value)); if (r) onChange(r); }}>
      {value === '' && <option value="" disabled>Choose an occurrence…</option>}
      {refs.map((r, i) => <option key={r.lineIndex} value={r.lineIndex}>{occurrenceLabel(r, i)}</option>)}
    </select>
  );
}

export function PhrasePicker({ line, phrase, start, onChange }: { line: string; phrase: string; start?: number; onChange: (phrase: string, start: number) => void }) {
  const tokens = [...line.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index!, end: m.index! + m[0].length }));
  const [anchor, setAnchor] = useState<number | null>(null);
  const occ = phraseOccurrences(line, phrase);
  // No pinned start: show a selection only if the phrase is unique in the line.
  const selStart = start ?? (occ.length === 1 ? occ[0] : -1);
  const selEnd = selStart >= 0 ? selStart + phrase.length : -1;
  const exact = !!phrase && selStart >= 0 && line.slice(selStart, selEnd) === phrase;

  const pick = (i: number, extend: boolean) => {
    if (extend && anchor !== null) {
      const [a, b] = [Math.min(anchor, i), Math.max(anchor, i)];
      onChange(line.slice(tokens[a].start, tokens[b].end), tokens[a].start);
    } else {
      setAnchor(i);
      onChange(tokens[i].text, tokens[i].start);
    }
  };

  return (
    <div>
      <p className="flex flex-wrap gap-x-1 gap-y-1 font-display text-[15px] leading-relaxed text-offwhite">
        {tokens.map((t, i) => {
          const on = exact && t.start >= selStart && t.end <= selEnd;
          return (
            <button key={i} type="button" aria-pressed={on} onClick={(e) => pick(i, e.shiftKey)} className={cn('rounded px-0.5 transition-colors', on ? 'bg-gold/25 text-gold-bright' : 'hover:bg-white/10')}>
              {t.text}
            </button>
          );
        })}
      </p>
      <p className="mt-1 font-mono-meta text-[10px] text-smoke">
        Click a word · shift-click to extend ·{' '}
        {!phrase ? 'no phrase' : exact
          ? <span className="text-emerald-400">✓ exact occurrence{occ.length > 1 ? ` ${occ.indexOf(selStart) + 1} of ${occ.length}` : ''}</span>
          : occ.length > 1 ? <span className="text-gold">needs re-anchoring — pick which copy</span> : <span className="text-blood">✗ not in line</span>}
      </p>
    </div>
  );
}

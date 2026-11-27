// Source-occurrence identity. A character range alone never identifies WHICH copy
// of a repeated lyric line was selected, so every target carries its canonical
// line position (global lineIndex + section index/occurrence + line-in-section,
// plus the canonical line id when the stored song has one) and the source
// snapshot it was taken from.
//
// OFFSET CONVENTION: every `start`/`end` is a UTF-16 code-unit index into the
// exact canonical line string (JavaScript String indexing), end exclusive.
// Code-point offsets are never used.
//
// Resolution never guesses: no string-equality first match, no normalization,
// no fuzzy matching. A legacy text-only anchor is migrated only when exactly one
// candidate occurrence exists; otherwise it is left unresolved for re-anchoring.
import type { SourceLineRef } from './types';

export const OFFSET_CONVENTION = 'utf16' as const;

export type CanonicalLine = Required<Pick<SourceLineRef, 'section' | 'line' | 'lineIndex' | 'sectionIndex' | 'sectionOccurrence' | 'lineInSection'>> & { lineId?: string };

function lineText(raw: any): string | null {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw.text === 'string') return raw.text;
  return null;
}

/** Canonical lines in source order with full positional identity. Read-only. */
export function canonicalLines(song: any): CanonicalLine[] {
  const out: CanonicalLine[] = [];
  if (!Array.isArray(song?.lyrics)) return out;
  const seen = new Map<string, number>();
  song.lyrics.forEach((section: any, sectionIndex: number) => {
    const name = typeof section?.section === 'string' ? section.section : '';
    const sectionOccurrence = seen.get(name) ?? 0;
    seen.set(name, sectionOccurrence + 1);
    let lineInSection = 0;
    for (const raw of Array.isArray(section?.lines) ? section.lines : []) {
      const text = lineText(raw);
      if (text === null) continue;
      const id = raw && typeof raw === 'object' && typeof raw.id === 'string' ? raw.id : undefined;
      out.push({ section: name, line: text, lineIndex: out.length, sectionIndex, sectionOccurrence, lineInSection: lineInSection++, ...(id ? { lineId: id } : {}) });
    }
  });
  return out;
}

/** Deterministic fingerprint of the lyric structure (labels, ids, exact text). */
export function sourceSnapshot(song: any): string {
  const s = JSON.stringify(canonicalLines(song).map((l) => [l.sectionIndex, l.section, l.lineId ?? null, l.line]));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `lyr-${(h >>> 0).toString(16).padStart(8, '0')}-${s.length}`;
}

/** True when a stored line reference still names this exact canonical line. */
export function refMatchesCanonical(ref: SourceLineRef, canon: CanonicalLine[]): boolean {
  const c = canon[ref.lineIndex];
  if (!c || c.line !== ref.line) return false;
  if (ref.sectionIndex !== undefined && ref.sectionIndex !== c.sectionIndex) return false;
  if (ref.lineInSection !== undefined && ref.lineInSection !== c.lineInSection) return false;
  if (ref.lineId !== undefined && ref.lineId !== c.lineId) return false;
  return true;
}

export function toRef(c: CanonicalLine): SourceLineRef {
  return { ...c };
}

export type Resolved = { ok: true; lineIndex: number; start: number; end: number };
export type Unresolved = { ok: false; reason: 'missing-line' | 'ambiguous-line' | 'missing-phrase' | 'ambiguous-phrase' };

/** Every exact occurrence (UTF-16 start) of a phrase within one line. */
export function phraseOccurrences(line: string, phrase: string): number[] {
  const out: number[] = [];
  if (!phrase) return out;
  for (let i = line.indexOf(phrase); i >= 0; i = line.indexOf(phrase, i + 1)) out.push(i);
  return out;
}

/**
 * Resolve an anchor against the excerpt's line refs. Pinned lineIndex/start are
 * checked exactly; missing pins resolve only when exactly one occurrence exists.
 */
export function resolveOccurrence(
  refs: SourceLineRef[],
  a: { line: string; phrase: string; lineIndex?: number; start?: number }
): Resolved | Unresolved {
  let ref: SourceLineRef | undefined;
  if (a.lineIndex !== undefined) {
    ref = refs.find((r) => r.lineIndex === a.lineIndex);
    if (!ref || ref.line !== a.line) return { ok: false, reason: 'missing-line' };
  } else {
    const m = refs.filter((r) => r.line === a.line);
    if (m.length === 0) return { ok: false, reason: 'missing-line' };
    if (m.length > 1) return { ok: false, reason: 'ambiguous-line' };
    ref = m[0];
  }
  if (!a.phrase) return { ok: false, reason: 'missing-phrase' };
  if (a.start !== undefined) {
    return ref.line.slice(a.start, a.start + a.phrase.length) === a.phrase
      ? { ok: true, lineIndex: ref.lineIndex, start: a.start, end: a.start + a.phrase.length }
      : { ok: false, reason: 'missing-phrase' };
  }
  const occ = phraseOccurrences(ref.line, a.phrase);
  if (occ.length === 0) return { ok: false, reason: 'missing-phrase' };
  if (occ.length > 1) return { ok: false, reason: 'ambiguous-phrase' };
  return { ok: true, lineIndex: ref.lineIndex, start: occ[0], end: occ[0] + a.phrase.length };
}

export const UNRESOLVED_MESSAGE: Record<Unresolved['reason'], string> = {
  'missing-line': 'its source line is not in the excerpt at the recorded position',
  'ambiguous-line': 'the same line text occurs more than once — needs re-anchoring to one occurrence',
  'missing-phrase': 'the phrase is not an exact slice of its line',
  'ambiguous-phrase': 'the phrase occurs more than once in its line — needs re-anchoring to one occurrence',
};

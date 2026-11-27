// Upgrade stored studies to occurrence-safe anchors without guessing.
// Unambiguous legacy anchors gain their canonical line identity; ambiguous ones
// are flagged "needs-reanchoring" and stay unrendered until the creator chooses.
import { migrateCandidate } from './entendreCandidates';
import { canonicalLines, refMatchesCanonical, resolveOccurrence, sourceSnapshot, toRef, type CanonicalLine } from './occurrence';
import type { AnchorStatus, OccurrencePin, PoeticPictionStudy, SourceLineRef } from './types';

type Pinned = OccurrencePin & { anchorStatus?: AnchorStatus };

function pin<T extends Pinned>(item: T, refs: SourceLineRef[], line: string, phrase: string): T {
  if (item.anchorStatus || (item.lineIndex !== undefined && item.start !== undefined)) return item;
  const r = resolveOccurrence(refs, { line, phrase, lineIndex: item.lineIndex, start: item.start });
  if (r.ok) return { ...item, lineIndex: r.lineIndex, start: r.start };
  if (r.reason === 'ambiguous-line' || r.reason === 'ambiguous-phrase') return { ...item, anchorStatus: 'needs-reanchoring' };
  return item;
}

function uniqueIndex(refs: SourceLineRef[], line: string): number | 'ambiguous' | undefined {
  const m = refs.filter((r) => r.line === line);
  return m.length === 1 ? m[0].lineIndex : m.length > 1 ? 'ambiguous' : undefined;
}

export function fillRef(ref: SourceLineRef, canon: CanonicalLine[]): SourceLineRef {
  return refMatchesCanonical(ref, canon) ? toRef(canon[ref.lineIndex]) : ref;
}

export function migrateStudy(study: PoeticPictionStudy, song: any): PoeticPictionStudy {
  const canon = canonicalLines(song);
  const refs = study.sourceLines.map((r) => fillRef(r, canon));
  const allMatch = refs.every((r) => refMatchesCanonical(r, canon));
  return {
    ...study,
    sourceLines: refs,
    // A legacy study without a snapshot adopts the current one only if every line still matches.
    sourceSnapshot: study.sourceSnapshot ?? (allMatch ? sourceSnapshot(song) : undefined),
    soundSpans: study.soundSpans.map((s) => pin(s, refs, s.line, s.phrase)),
    references: study.references.map((r) => (r.phrase ? pin(r, refs, r.line, r.phrase) : r)),
    imageModules: study.imageModules.map((m) => pin(m, refs, m.anchorLine, m.anchorPhrase)),
    connections: study.connections.map((c) => {
      if (c.anchorStatus || (c.fromIndex !== undefined && c.toIndex !== undefined)) return c;
      const f = c.fromIndex ?? uniqueIndex(refs, c.fromLine);
      const t = c.toIndex ?? uniqueIndex(refs, c.toLine);
      if (f === 'ambiguous' || t === 'ambiguous') return { ...c, anchorStatus: 'needs-reanchoring' as const };
      return { ...c, fromIndex: f, toIndex: t };
    }),
    entendreCandidates: study.entendreCandidates?.map((c) => migrateCandidate(c, canon)),
  };
}

/**
 * Explicitly accept the current source snapshot. Succeeds only when every
 * selected line still matches its canonical position; anchors are re-stamped
 * (which voids candidate reviews, since the approved source changed).
 */
export function revalidateSnapshot(study: PoeticPictionStudy, song: any): { study: PoeticPictionStudy; problems: string[] } {
  const canon = canonicalLines(song);
  const problems = study.sourceLines.filter((r) => !refMatchesCanonical(r, canon)).map((r) => `Line ${r.lineIndex + 1} (“${r.line}”) no longer matches the source.`);
  if (problems.length) return { study, problems };
  const snap = sourceSnapshot(song);
  const now = new Date().toISOString();
  return {
    problems,
    study: {
      ...study,
      sourceSnapshot: snap,
      sourceLines: study.sourceLines.map((r) => fillRef(r, canon)),
      entendreCandidates: study.entendreCandidates?.map((c) => {
        if (c.sourceSnapshot === snap || !refMatchesCanonical(c, canon)) return c;
        const { review: _r, ...rest } = c;
        return { ...rest, sourceSnapshot: snap, updatedAt: now, ...(c.review ? { reviewVoidedAt: now } : {}), state: c.state === 'accepted' ? 'candidate' : c.state };
      }),
    },
  };
}

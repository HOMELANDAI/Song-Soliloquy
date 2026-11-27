// Manual Meaning Layers candidates — creator proposals over exact lyric
// occurrences. They live on the study record only; the song is read, never written.
import { canonicalLines, phraseOccurrences, refMatchesCanonical, sourceSnapshot, type CanonicalLine } from './occurrence';
import { newId } from './studyFactory';
import type { PoeticPictionEntendreCandidate, PoeticPictionStudyState, SourceLineRef } from './types';

export type CandidateIssue = { code: string; message: string };

export function candidateLevel(c: Pick<PoeticPictionEntendreCandidate, 'type'>): 2 | 3 {
  return c.type === 'triple_entendre' ? 3 : 2;
}

/** Substantive content an approval covers. State and review metadata are excluded. */
export function candidateFingerprint(c: PoeticPictionEntendreCandidate): string {
  return JSON.stringify([
    c.type, c.lineIndex, c.sectionIndex ?? null, c.lineInSection ?? null, c.lineId ?? null, c.sourceSnapshot ?? null,
    c.line, c.start, c.phrase, c.confidence,
    c.meanings.map((m) => [m.meaning.trim(), m.evidence.trim()]),
  ]);
}

export function hasCurrentReview(c: PoeticPictionEntendreCandidate): boolean {
  return !!c.review && c.review.fingerprint === candidateFingerprint(c);
}

/** Identity fields copied from one canonical line occurrence. */
export function lineIdentity(ref: SourceLineRef) {
  return {
    lineIndex: ref.lineIndex, line: ref.line,
    ...(ref.lineId !== undefined ? { lineId: ref.lineId } : {}),
    sectionIndex: ref.sectionIndex, sectionOccurrence: ref.sectionOccurrence, lineInSection: ref.lineInSection,
  };
}

export function createCandidate(occ: SourceLineRef & { start: number; phrase: string }, snapshot?: string): PoeticPictionEntendreCandidate {
  const now = new Date().toISOString();
  return {
    id: newId('cand'),
    type: 'double_entendre',
    ...lineIdentity(occ),
    start: occ.start,
    phrase: occ.phrase,
    end: occ.start + occ.phrase.length,
    offsets: 'utf16',
    ...(snapshot ? { sourceSnapshot: snapshot } : {}),
    meanings: [{ meaning: '', evidence: '' }, { meaning: '', evidence: '' }],
    confidence: 'medium',
    state: 'candidate',
    createdAt: now,
    updatedAt: now,
  };
}

/** Errors that block a candidate from acceptance (unique exact anchor, reading counts, evidence). */
export function validateCandidate(c: PoeticPictionEntendreCandidate, song: any, refs?: SourceLineRef[]): CandidateIssue[] {
  const out: CandidateIssue[] = [];
  if (c.anchorStatus === 'needs-reanchoring') out.push({ code: 'candidate-needs-reanchoring', message: 'Needs re-anchoring — choose which occurrence this reading belongs to.' });
  if (!refMatchesCanonical(c, canonicalLines(song))) out.push({ code: 'candidate-line', message: 'Candidate line is not the canonical lyric at that position.' });
  if (c.sourceSnapshot && c.sourceSnapshot !== sourceSnapshot(song)) out.push({ code: 'candidate-stale', message: 'Source lyrics changed since this anchor was set — revalidate before accepting.' });
  if (!c.phrase || c.line.slice(c.start, c.start + c.phrase.length) !== c.phrase) out.push({ code: 'candidate-anchor', message: 'Candidate phrase is not an exact occurrence in its line.' });
  if (refs && !refs.some((r) => r.lineIndex === c.lineIndex && r.line === c.line)) out.push({ code: 'candidate-outside', message: 'Candidate line is outside the selected excerpt.' });
  const lvl = candidateLevel(c);
  if (c.meanings.length !== lvl) out.push({ code: `candidate-e${lvl}-count`, message: `E${lvl} candidate needs exactly ${lvl} readings; ${c.meanings.length} entered.` });
  c.meanings.forEach((m, i) => {
    if (!m.meaning.trim()) out.push({ code: 'candidate-meaning', message: `Reading ${i + 1} is empty.` });
    // Every reading — the surface reading included — needs recorded support.
    if (!m.evidence.trim()) out.push({ code: 'candidate-evidence', message: `Reading ${i + 1}${i === 0 ? ' (surface)' : ''} needs evidence.` });
  });
  return out;
}

const SUBSTANTIVE: Array<keyof PoeticPictionEntendreCandidate> = ['type', 'lineIndex', 'line', 'start', 'phrase', 'meanings', 'confidence', 'sectionIndex', 'lineInSection', 'lineId', 'sourceSnapshot', 'anchorStatus'];

/** Apply an edit. Substantive changes void any prior review and drop "accepted". */
export function editCandidate(c: PoeticPictionEntendreCandidate, patch: Partial<PoeticPictionEntendreCandidate>): PoeticPictionEntendreCandidate {
  let next = { ...c, ...patch, updatedAt: new Date().toISOString() };
  if (patch.type && patch.type !== c.type) {
    const lvl = candidateLevel(next);
    const m = next.meanings.slice(0, lvl);
    while (m.length < lvl) m.push({ meaning: '', evidence: '' });
    next.meanings = m;
  }
  const changed = SUBSTANTIVE.some((k) => k in patch) && candidateFingerprint(next) !== candidateFingerprint(c);
  if (changed) {
    const { review, ...rest } = next;
    next = review ? { ...rest, reviewVoidedAt: next.updatedAt } : rest;
    if (next.state === 'accepted') next.state = 'candidate';
  }
  return next;
}

/** Record an explicit review of the current content. Does not change state. */
export function reviewCandidate(c: PoeticPictionEntendreCandidate, note?: string): PoeticPictionEntendreCandidate {
  const { reviewVoidedAt: _cleared, ...rest } = c;
  return { ...rest, review: { reviewedAt: new Date().toISOString(), fingerprint: candidateFingerprint(c), note } };
}

/** State change. "accepted" only with a current review and zero validation errors. */
export function setCandidateState(
  c: PoeticPictionEntendreCandidate,
  state: PoeticPictionStudyState,
  song: any,
  refs?: SourceLineRef[]
): { candidate: PoeticPictionEntendreCandidate; blocked?: string } {
  if (state === 'accepted') {
    if (!hasCurrentReview(c)) return { candidate: c, blocked: 'Review the current wording before accepting.' };
    const errs = validateCandidate(c, song, refs);
    if (errs.length) return { candidate: c, blocked: errs[0].message };
  }
  return { candidate: { ...c, state, updatedAt: new Date().toISOString() } };
}

export function isDraft(c: PoeticPictionEntendreCandidate): boolean {
  return c.state !== 'accepted';
}

/** Every exact occurrence of a phrase within one line (UTF-16 starts). */
export const occurrencesInLine = phraseOccurrences;

/** Point a candidate at an explicitly chosen occurrence. Voids any prior review. */
export function reanchorCandidate(c: PoeticPictionEntendreCandidate, ref: SourceLineRef, start: number, phrase: string, snapshot: string): PoeticPictionEntendreCandidate {
  return editCandidate(c, { ...lineIdentity(ref), start, phrase, end: start + phrase.length, offsets: 'utf16', sourceSnapshot: snapshot, anchorStatus: undefined });
}

/**
 * Upgrade a stored candidate's anchor identity. The recorded lineIndex is the
 * canonical position, so a candidate whose text still matches there is filled
 * in place (its review carries forward — the approved occurrence is unchanged).
 * Otherwise the text is relocated only if it occurs exactly once in the song;
 * zero or several copies leave it unresolved, flagged for re-anchoring.
 */
export function migrateCandidate(c: PoeticPictionEntendreCandidate, canon: CanonicalLine[]): PoeticPictionEntendreCandidate {
  if (c.anchorStatus || c.sectionIndex !== undefined) return c;
  const at = canon[c.lineIndex];
  if (at && at.line === c.line) {
    const next = { ...c, ...lineIdentity(at), end: c.start + c.phrase.length, offsets: 'utf16' as const };
    return c.review && hasCurrentReview(c) ? { ...next, review: { ...c.review, fingerprint: candidateFingerprint(next) } } : next;
  }
  const copies = canon.filter((l) => l.line === c.line);
  if (copies.length === 1) return editCandidate(c, { ...lineIdentity(copies[0]), end: c.start + c.phrase.length, offsets: 'utf16' });
  const { review: _r, ...rest } = c;
  return { ...rest, anchorStatus: 'needs-reanchoring', state: c.state === 'rejected' ? 'rejected' : 'unresolved', ...(c.review ? { reviewVoidedAt: new Date().toISOString() } : {}) };
}

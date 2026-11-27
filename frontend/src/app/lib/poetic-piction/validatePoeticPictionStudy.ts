// Study validation. Errors block the "accepted" state; warnings allow save but stay visible.
import { exactLineExists, exactPhraseExistsInLine, validAnnotationAnchor } from './anchors';
import { buildPoeticPictionSource, type PoeticPictionSource } from './buildPoeticPictionSource';
import { getFormat, layerLabel, scopeAllowed } from './registry';
import type { PoeticPictionLayerId, PoeticPictionStudy } from './types';
import { hasCurrentReview, validateCandidate } from './entendreCandidates';
import { canonicalLines, refMatchesCanonical, resolveOccurrence, sourceSnapshot, UNRESOLVED_MESSAGE } from './occurrence';

export type ValidationIssue = { code: string; message: string };
export type ValidationResult = { errors: ValidationIssue[]; warnings: ValidationIssue[]; canAccept: boolean };

/** Expected supported-reading count by entendre type (E2 / E3). */
export function entendreLevel(type: string): 2 | 3 | null {
  const t = type.toLowerCase();
  if (t.includes('triple')) return 3;
  if (t.includes('double')) return 2;
  return null;
}

/** Whether the study (or canonical source) carries supported content for a layer. */
export function layerHasContent(study: PoeticPictionStudy, layer: PoeticPictionLayerId): boolean {
  switch (layer) {
    case 'sound': return study.soundSpans.length > 0;
    case 'figurative-language': return study.selectedFigurativeKeys.length > 0;
    case 'entendres': return study.selectedEntendreKeys.length > 0 || (study.entendreCandidates ?? []).some((c) => c.state !== 'rejected');
    case 'connections': return study.connections.some((c) => c.state === 'accepted');
    case 'references': return study.references.length > 0;
    case 'images': return study.imageModules.some((m) => m.state !== 'rejected');
  }
}

const SCOPE_LINES: Record<string, [number, number]> = {
  'single-bar': [1, 1],
  couplet: [2, 2],
  passage: [2, Infinity],
  verse: [2, Infinity],
};

export function validatePoeticPictionStudy(
  study: PoeticPictionStudy,
  song: any,
  sourceIn?: PoeticPictionSource
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const err = (code: string, message: string) => errors.push({ code, message });
  const warn = (code: string, message: string) => warnings.push({ code, message });

  // 1. song exists
  if (!song || !Array.isArray(song.lyrics)) {
    err('song-missing', 'Canonical song record not found.');
    return { errors, warnings, canAccept: false };
  }
  const source = sourceIn ?? buildPoeticPictionSource(song);
  const excerpt = study.exactExcerpt;
  const excerptSet = new Set(excerpt);

  // 2. at least one exact canonical line
  if (!excerpt.some((l) => exactLineExists(song, l))) err('excerpt-empty', 'Select at least one exact canonical lyric line.');

  // 5. every selected line is the canonical text AT ITS RECORDED POSITION (not merely somewhere)
  const canon = canonicalLines(song);
  study.sourceLines.forEach((ref) => {
    if (!refMatchesCanonical(ref, canon)) err('line-not-canonical', `Line ${ref.lineIndex + 1} is not the canonical lyric at that position: “${ref.line}”`);
  });

  // Source snapshot: a changed lyric source stays stale until explicitly revalidated.
  if (study.sourceSnapshot && study.sourceSnapshot !== sourceSnapshot(song)) {
    err('source-snapshot-stale', 'The source lyrics changed since this excerpt was selected — revalidate the excerpt before accepting.');
  }

  // Occurrence safety: every highlight must pin exactly one line occurrence + phrase slice.
  const refs = study.sourceLines;
  const reanchor = (label: string, a: { line: string; phrase: string; lineIndex?: number; start?: number; anchorStatus?: string }) => {
    if (!a.phrase || !refs.some((r) => r.line === a.line)) return;
    const r = a.anchorStatus === 'needs-reanchoring' ? ({ ok: false, reason: 'ambiguous-line' } as const) : resolveOccurrence(refs, a);
    if (!r.ok && (r.reason === 'ambiguous-line' || r.reason === 'ambiguous-phrase')) err('anchor-needs-reanchoring', `${label}: ${UNRESOLVED_MESSAGE[r.reason]}.`);
  };
  source.figurative.filter((f) => study.selectedFigurativeKeys.includes(f.key)).forEach((f) => reanchor(`Figurative “${f.phrase}”`, { line: f.line, phrase: f.phrase, ...study.detectionOccurrences?.[f.key] }));
  source.entendres.filter((e) => study.selectedEntendreKeys.includes(e.key)).forEach((e) => reanchor(`Entendre “${e.phrase}”`, { line: e.line, phrase: e.phrase, ...study.detectionOccurrences?.[e.key] }));
  study.soundSpans.forEach((x) => reanchor(`Sound span “${x.phrase}”`, x));
  study.references.forEach((x) => reanchor(`Reference “${x.label || x.phrase}”`, x));
  study.imageModules.filter((m) => m.state !== 'rejected').forEach((m) => reanchor(`Image “${m.label || m.anchorPhrase}”`, { line: m.anchorLine, phrase: m.anchorPhrase, lineIndex: m.lineIndex, start: m.start, anchorStatus: m.anchorStatus }));
  study.connections.filter((c) => c.anchorStatus === 'needs-reanchoring').forEach((c) => err('anchor-needs-reanchoring', `A ${c.type} connection joins a repeated line — choose which occurrence.`));

  // 15. quoted excerpt is the canonical text and nothing else (commentary lives outside)
  if (excerpt.length !== study.sourceLines.length || excerpt.some((l, i) => l !== study.sourceLines[i]?.line)) {
    err('excerpt-modified', 'Quoted excerpt differs from the selected canonical lines — commentary must stay outside the quotation.');
  }

  // 6. format exists
  const format = getFormat(study.formatId);
  if (!format) {
    err('format-unknown', `Format “${study.formatId}” is not in the registry.`);
  } else {
    // 7. scope allowed
    if (!scopeAllowed(study.formatId, study.scopeId)) err('scope-not-allowed', `${format.name} does not allow the “${study.scopeId}” scope.`);
    const [min, max] = SCOPE_LINES[study.scopeId] ?? [1, Infinity];
    if (excerpt.length && (excerpt.length < min || excerpt.length > max)) {
      warn('scope-line-count', `Scope “${study.scopeId}” expects ${min === max ? min : `${min}+`} line(s); ${excerpt.length} selected.`);
    }
    // 8. primary layers supported or explicitly unavailable
    format.primary_layers.forEach((layer) => {
      if (!layerHasContent(study, layer) && !(study.unavailableLayers ?? []).includes(layer)) {
        err('primary-layer-unsupported', `Primary layer “${layerLabel(layer)}” has no supported content — add it or mark it unavailable.`);
      }
    });
  }

  // 3. figurative anchors
  study.selectedFigurativeKeys.forEach((key) => {
    const f = source.figurative.find((x) => x.key === key);
    if (!f || !validAnnotationAnchor(song, f.phrase, f.line)) err('figurative-anchor', `Figurative selection ${key} has no exact anchor.`);
    else if (!excerptSet.has(f.line)) warn('figurative-outside', `“${f.phrase}” is outside the selected excerpt.`);
  });

  // 4, 9, 10. entendre anchors + E2 / E3 counts
  study.selectedEntendreKeys.forEach((key) => {
    const e = source.entendres.find((x) => x.key === key);
    if (!e || !validAnnotationAnchor(song, e.phrase, e.line)) { err('entendre-anchor', `Entendre selection ${key} has no exact anchor.`); return; }
    const level = entendreLevel(e.type);
    if (level && e.meanings.length !== level) {
      err(`entendre-e${level}-count`, `E${level} “${e.phrase}” needs exactly ${level} supported readings; ${e.meanings.length} stored.`);
    }
  });

  // Manual Meaning Layers candidates — exact occurrence, E2/E3 counts, explicit review.
  const candidates = (study.entendreCandidates ?? []).filter((c) => c.state !== 'rejected');
  candidates.forEach((c) => {
    const issues = validateCandidate(c, song, study.sourceLines);
    const label = c.phrase ? `“${c.phrase}”` : 'Untitled candidate';
    issues.forEach((i) => {
      // Anchor integrity always blocks; incomplete readings block only an accepted candidate.
      const blocking = ['candidate-line', 'candidate-anchor', 'candidate-needs-reanchoring', 'candidate-stale'].includes(i.code) || c.state === 'accepted';
      (blocking ? err : warn)(i.code, `${label}: ${i.message}`);
    });
    if (c.state === 'accepted' && !hasCurrentReview(c)) err('candidate-review-stale', `${label} is accepted without a review of its current wording.`);
  });
  const drafts = candidates.filter((c) => c.state !== 'accepted');
  if (drafts.length) warn('candidate-draft', `${drafts.length} Meaning Layers candidate(s) are unapproved and stay labelled as drafts on the board.`);

  // 11. confirmed rhyme families require audio verification
  study.soundSpans.forEach((s) => {
    if (!validAnnotationAnchor(song, s.phrase, s.line)) err('sound-anchor', `Sound span “${s.phrase}” is not an exact phrase in its line.`);
  });
  const unverified = [...new Set(study.soundSpans.filter((s) => !s.audioVerified).map((s) => s.family))];
  if (unverified.length) {
    const msg = `Rhyme families ${unverified.join(', ')} are PROVISIONAL (not audio verified).`;
    if (study.formatId === 'rhyme-map') err('rhyme-provisional', `${msg} Confirmed Rhyme Maps require audioVerified=true.`);
    else warn('rhyme-provisional', msg);
  }

  // 12. references separate verified fact from interpretation
  study.references.forEach((r) => {
    if (r.phrase && !validAnnotationAnchor(song, r.phrase, r.line)) err('reference-anchor', `Reference “${r.label}” is not anchored to an exact phrase.`);
    if (r.verified && !r.sourceNote?.trim()) err('reference-unsourced', `Reference “${r.label}” is marked verified but has no source note.`);
    if (!r.verified && r.context.trim()) warn('reference-unverified', `Reference “${r.label}” context is unverified — it will display as unverified, not as fact.`);
  });

  // connections
  study.connections.forEach((c) => {
    if (!excerptSet.has(c.fromLine) || !excerptSet.has(c.toLine)) err('connection-anchor', 'A connection references a line outside the excerpt.');
    if (c.state === 'candidate' || c.state === 'unresolved') warn('connection-unconfirmed', `A ${c.type} connection is not creator-confirmed yet.`);
  });

  // image modules
  study.imageModules.forEach((m) => {
    if (m.state === 'rejected') return;
    if (!validAnnotationAnchor(song, m.anchorPhrase, m.anchorLine)) err('image-anchor', `Image module “${m.label || m.id}” anchor is not an exact phrase in its line.`);
    if (!m.interpretation.trim()) warn('image-note', `Image module “${m.label || m.id}” has no interpretation note.`);
  });

  // 13. Guess the Bar opening state hides the answer lyric
  if (study.formatId === 'guess-the-bar') {
    const leaks = study.imageModules.some((m) =>
      excerpt.some((l) => [m.label, m.interpretation, m.imagePrompt].some((t) => t && exactPhraseExistsInLine(l, t)))
    ) || excerpt.some((l) => study.episodeTitle && exactPhraseExistsInLine(l, study.episodeTitle));
    if (leaks) err('guess-leak', 'Guess the Bar opening content contains the answer lyric.');
  }

  // One Bar, Two Pictures
  if (study.formatId === 'one-bar-two-pictures') {
    const live = study.imageModules.filter((m) => m.state !== 'rejected').length;
    if (live !== 2) warn('obtp-count', `One Bar, Two Pictures expects 2 pictures; ${live} attached.`);
  }

  // 14. source credit
  if (!study.artist.trim() || !study.song.trim()) err('credit-missing', 'Source credit (artist and song) is required.');

  if (source.excluded.figurative || source.excluded.entendres) {
    warn('upstream-anchor', `${source.excluded.figurative + source.excluded.entendres} canonical detection(s) failed exact anchoring and were excluded — flag upstream.`);
  }

  return { errors, warnings, canAccept: errors.length === 0 };
}

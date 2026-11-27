// Source-integrity regressions: duplicate-line anchoring, legacy migration,
// stale snapshots, all-reading evidence, E3 badges, and the original registry.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { buildPoeticPictionSource, excerptSupport } from '../buildPoeticPictionSource';
import { applyFormat, createStudy, duplicateStudy } from '../studyFactory';
import { createLocalStudyStore } from '../studyStore';
import { canonicalLines, sourceSnapshot, OFFSET_CONVENTION } from '../occurrence';
import { migrateStudy, revalidateSnapshot } from '../migrateStudy';
import { createCandidate, editCandidate, hasCurrentReview, migrateCandidate, reviewCandidate, setCandidateState, validateCandidate } from '../entendreCandidates';
import { validatePoeticPictionStudy } from '../validatePoeticPictionStudy';
import { FORMATS, REGISTRY } from '../registry';
import { boardData } from '../../../components/poetic-piction/board/boardModel';
import { PoeticPictionPreview } from '../../../components/poetic-piction/PoeticPictionPreview';
import { CandidateEditor } from '../../../components/poetic-piction/CandidateEditor';
import type { PoeticPictionEntendreCandidate, PoeticPictionStudy } from '../types';

// Isolated fixture — never a production song. The same line appears twice in the
// first Hook, once more in a SECOND section also labelled "Hook".
const L = 'Run it up, run it up, I run the city';
const dup: any = {
  id: 'pp-dup-fixture', canonicalSlug: 'pp-dup-fixture', metadata: { artist: 'Fixture', song: 'Duplicate Lines' },
  lyrics: [
    { section: 'Hook', lines: [{ id: 'd1', text: L }, { id: 'd2', text: 'Bars on bars' }, { id: 'd3', text: L }] },
    { section: 'Verse', lines: [{ id: 'd4', text: 'Keep the key in the door' }] },
    { section: 'Hook', lines: [{ id: 'd5', text: L }] },
  ],
  bar_analysis: [], key_bars: [], hottest_bar: null, entendres: [],
  figurative_language: [{ type: 'metaphor', phrase: 'run the city', line: L, section: 'Hook', meaning: 'Control' }],
};
const frozen = JSON.stringify(dup);
const canon = canonicalLines(dup);
const source = buildPoeticPictionSource(dup);

function study(lineIdx: number[], format: PoeticPictionStudy['formatId'] = 'meaning-layers'): PoeticPictionStudy {
  const s = applyFormat(createStudy({ episodeId: 'PP-090', songSlug: source.slug, artist: 'Fixture', song: 'Duplicate Lines' }), format);
  const refs = lineIdx.map((i) => canon[i]);
  return { ...s, scopeId: 'passage', sourceLines: refs, exactExcerpt: refs.map((r) => r.line), sourceSnapshot: sourceSnapshot(dup), selectedFigurativeKeys: [], unavailableLayers: ['images'], sequenceId: 'read-first' };
}
function cand(lineIndex: number, start = 11, type: PoeticPictionEntendreCandidate['type'] = 'double_entendre', surfaceEvidence = 'Chanted twice as accumulation') {
  let c = createCandidate({ ...canon[lineIndex], start, phrase: 'run it up' }, sourceSnapshot(dup));
  c = editCandidate(c, { type });
  return editCandidate(c, { meanings: [{ meaning: 'Stack money', evidence: surfaceEvidence }, { meaning: 'Run a play', evidence: 'Sports framing' }, ...(type === 'triple_entendre' ? [{ meaning: 'Run the block', evidence: 'Street framing' }] : [])] });
}
const preview = (s: PoeticPictionStudy) =>
  render(<PoeticPictionPreview study={s} source={source} support={excerptSupport(source, s.exactExcerpt)} focusId={null} onFocus={() => {}} />).container;
const markedLines = (el: HTMLElement) => [...el.querySelectorAll('[data-spine] [data-marks]')].map((m) => Number(m.closest('[data-source-line]')!.getAttribute('data-source-line')));

describe('canonical line identity', () => {
  it('distinguishes repeated text and repeated section labels; offsets are UTF-16', () => {
    expect(OFFSET_CONVENTION).toBe('utf16');
    expect(canon.map((l) => [l.lineIndex, l.section, l.sectionIndex, l.sectionOccurrence, l.lineInSection, l.lineId])).toEqual([
      [0, 'Hook', 0, 0, 0, 'd1'], [1, 'Hook', 0, 0, 1, 'd2'], [2, 'Hook', 0, 0, 2, 'd3'], [3, 'Verse', 1, 0, 0, 'd4'], [4, 'Hook', 2, 1, 0, 'd5'],
    ]);
    const emoji: any = { lyrics: [{ section: 'x', lines: ['🔥 run 🔥 run'] }] };
    const c = createCandidate({ ...canonicalLines(emoji)[0], start: '🔥 run 🔥 '.length, phrase: 'run' });
    expect(c.start).toBe(10); // UTF-16 code units (each 🔥 is 2), not code points (8)
    expect(c.end).toBe(13);
  });
});

describe('duplicate-line rendering', () => {
  it('second of two identical lines in one section: only that line is highlighted', () => {
    const el = preview({ ...study([0, 1, 2]), entendreCandidates: [cand(2)] });
    expect(markedLines(el)).toEqual([2]);
    expect(el.querySelector('[data-spine]')!.textContent).toBe(L + 'Bars on bars' + L);
  });
  it('same line in a different section with the same label: only the chosen occurrence', () => {
    const el = preview({ ...study([0, 1, 2, 3, 4]), entendreCandidates: [cand(4)] });
    expect(markedLines(el)).toEqual([4]);
    const el0 = preview({ ...study([0, 1, 2, 3, 4]), entendreCandidates: [cand(0)] });
    expect(markedLines(el0)).toEqual([0]);
  });
  it('second phrase occurrence within the line', () => {
    const el = preview({ ...study([0]), entendreCandidates: [cand(0, 11)] });
    const p = el.querySelector('[data-source-line="0"]')!;
    const mark = p.querySelector('[data-marks]')!;
    expect(mark.textContent).toBe('run it up');
    expect(p.textContent!.slice(0, p.textContent!.indexOf(mark.textContent!) + 9)).toBe('Run it up, run it up');
    expect(p.textContent!.indexOf('run it up')).toBe(11);
  });
  it('separate explicit targets annotate separate copies — never copied automatically', () => {
    const d = boardData({ ...study([0, 2]), entendreCandidates: [cand(0), cand(2)] }, source, ['entendres']);
    expect(d.marks.map((m) => m.lineIndex)).toEqual([0, 2]);
    const one = boardData({ ...study([0, 2]), entendreCandidates: [cand(2)] }, source, ['entendres']);
    expect(one.marks.map((m) => m.lineIndex)).toEqual([2]);
  });
  it('E3 draft renders E3?, never E2?', () => {
    const el = preview({ ...study([0]), entendreCandidates: [cand(0, 11, 'triple_entendre')] });
    expect(el.textContent).toContain('E3?');
    expect(el.textContent).not.toContain('E2?');
    const d = boardData({ ...study([0]), entendreCandidates: [cand(0, 11, 'triple_entendre')] }, source, ['entendres']);
    expect(d.marks[0].label).toBe('E3?');
    expect(d.candidates[0].meanings).toHaveLength(3);
  });
});

describe('persistence keeps the exact occurrence', () => {
  it('save/reload, Edit (reload + edit), Duplicate, and board render', async () => {
    const mem = new Map<string, string>();
    const store = createLocalStudyStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) });
    const s = { ...study([0, 1, 2]), entendreCandidates: [reviewCandidate(cand(2))], soundSpans: [{ id: 'snd1', line: L, lineIndex: 2, start: 11, phrase: 'run it up', family: 'A', audioVerified: false }] };
    await store.save(s);
    const back = (await store.get(s.id))!;
    expect(back.sourceLines.map((r) => [r.lineIndex, r.lineId, r.sectionOccurrence, r.lineInSection])).toEqual([[0, 'd1', 0, 0], [1, 'd2', 0, 1], [2, 'd3', 0, 2]]);
    expect(back.entendreCandidates![0]).toMatchObject({ lineIndex: 2, lineId: 'd3', start: 11, end: 20, offsets: 'utf16', sourceSnapshot: sourceSnapshot(dup) });
    expect(hasCurrentReview(back.entendreCandidates![0])).toBe(true);
    expect(migrateStudy(back, dup)).toEqual(back); // idempotent on current data
    expect(markedLines(preview(back))).toEqual([2]);
    const edited = { ...back, entendreCandidates: [editCandidate(back.entendreCandidates![0], { confidence: 'high' })] };
    await store.save(edited);
    expect((await store.get(s.id))!.entendreCandidates![0].lineIndex).toBe(2);
    const copy = await store.save(duplicateStudy(back));
    expect(copy.id).not.toBe(back.id);
    expect(copy.entendreCandidates![0]).toMatchObject({ lineIndex: 2, start: 11 });
    expect(boardData(copy, source, ['sound']).marks.map((m) => [m.lineIndex, m.start])).toEqual([[2, 11]]);
    expect(JSON.stringify(dup)).toBe(frozen);
  });
});

describe('legacy anchors', () => {
  const legacyBase = () => ({ ...study([0, 1, 2]), sourceLines: [0, 1, 2].map((i) => ({ section: 'Hook', line: canon[i].line, lineIndex: i })), sourceSnapshot: undefined });
  it('ambiguous text-only anchors stay unresolved, unrendered, and block acceptance', () => {
    const legacy: PoeticPictionStudy = { ...legacyBase(), soundSpans: [{ id: 's', line: L, phrase: 'run it up', family: 'A', audioVerified: true }], imageModules: [{ id: 'i', anchorLine: L, anchorPhrase: 'city', interpretation: 'x', state: 'candidate' }], connections: [{ id: 'c', type: 'callback', fromLine: L, toLine: 'Bars on bars', explanation: '', state: 'accepted' }] };
    const m = migrateStudy(legacy, dup);
    expect(m.soundSpans[0].anchorStatus).toBe('needs-reanchoring');
    expect(m.imageModules[0].anchorStatus).toBe('needs-reanchoring');
    expect(m.connections[0].anchorStatus).toBe('needs-reanchoring');
    expect(m.sourceLines[2]).toMatchObject({ lineId: 'd3', sectionIndex: 0, lineInSection: 2 });
    const d = boardData(m, source, ['sound', 'images']);
    expect(d.marks).toEqual([]);
    expect(d.unresolved.map((u) => u.id).sort()).toEqual(['i', 's']);
    const v = validatePoeticPictionStudy(m, dup, source);
    expect(v.errors.filter((e) => e.code === 'anchor-needs-reanchoring')).toHaveLength(3);
    expect(v.canAccept).toBe(false);
  });
  it('unambiguous text-only anchors migrate to their single occurrence', () => {
    const m = migrateStudy({ ...legacyBase(), soundSpans: [{ id: 's', line: 'Bars on bars', phrase: 'Bars', family: 'A', audioVerified: true }] }, dup);
    expect(m.soundSpans[0]).toMatchObject({ lineIndex: 1, start: 0 });
    expect(m.soundSpans[0].anchorStatus).toBeUndefined();
    expect(m.sourceSnapshot).toBe(sourceSnapshot(dup));
    const phraseTwice = migrateStudy({ ...legacyBase(), soundSpans: [{ id: 's', line: 'Bars on bars', phrase: 'ars', family: 'A', audioVerified: true }] }, dup);
    expect(phraseTwice.soundSpans[0].anchorStatus).toBe('needs-reanchoring');
  });
  it('stored detection on a repeated line needs an explicit occurrence choice', () => {
    const s = { ...study([0, 2]), selectedFigurativeKeys: [source.figurative[0].key] };
    expect(validatePoeticPictionStudy(s, dup, source).errors.map((e) => e.code)).toContain('anchor-needs-reanchoring');
    expect(boardData(s, source, ['figurative-language']).marks).toEqual([]);
    const pinned = { ...s, detectionOccurrences: { [source.figurative[0].key]: { lineIndex: 2, start: L.indexOf('run the city') } } };
    expect(validatePoeticPictionStudy(pinned, dup, source).errors.map((e) => e.code)).not.toContain('anchor-needs-reanchoring');
    expect(markedLines(preview({ ...pinned, formatId: 'bar-anatomy', layerVisibility: { 'figurative-language': true } }))).toEqual([2]);
  });
  it('legacy candidates: matching position upgrades in place; ambiguous moves become unresolved', () => {
    const reviewed = reviewCandidate(cand(2));
    const { lineId: _a, sectionIndex: _b, sectionOccurrence: _c, lineInSection: _d, end: _e, offsets: _f, sourceSnapshot: _g, ...bare } = reviewed;
    const legacy = { ...bare, review: { ...reviewed.review!, fingerprint: '' } } as PoeticPictionEntendreCandidate;
    const ok = migrateCandidate(reviewCandidate(legacy), canon);
    expect(ok).toMatchObject({ lineIndex: 2, lineId: 'd3', sectionIndex: 0, lineInSection: 2 });
    expect(hasCurrentReview(ok)).toBe(true);
    const moved = migrateCandidate({ ...reviewCandidate(legacy), lineIndex: 1, state: 'accepted' }, canon);
    expect(moved).toMatchObject({ anchorStatus: 'needs-reanchoring', state: 'unresolved' });
    expect(moved.review).toBeUndefined();
    expect(setCandidateState(reviewCandidate(moved), 'accepted', dup, canon).blocked).toMatch(/re-anchoring/);
    expect(boardData({ ...study([0, 1, 2]), entendreCandidates: [moved] }, source, ['entendres']).marks).toEqual([]);
  });
  it('editor shows "needs re-anchoring" and repairs only by explicit choice', () => {
    const moved = migrateCandidate({ ...cand(2), lineIndex: 1, sectionIndex: undefined }, canon);
    let s: PoeticPictionStudy = { ...study([0, 1, 2]), entendreCandidates: [moved] };
    const H = () => <CandidateEditor study={s} song={dup} onChange={(c) => { s = { ...s, entendreCandidates: c }; v.rerender(<MemoryRouter><H /></MemoryRouter>); }} />;
    const v = render(<MemoryRouter><H /></MemoryRouter>);
    expect(screen.getByRole('status').textContent).toMatch(/Needs re-anchoring/);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '2' } });
    expect(s.entendreCandidates![0]).toMatchObject({ lineIndex: 2, lineId: 'd3' });
    expect(s.entendreCandidates![0].anchorStatus).toBeUndefined();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('stale source snapshot', () => {
  const changed = (i: number, text: string) => ({ ...dup, lyrics: dup.lyrics.map((sec: any) => ({ ...sec, lines: sec.lines.map((l: any) => (l.id === `d${i + 1}` ? { ...l, text } : l)) })) });
  it('changed source stays stale until explicitly revalidated', () => {
    const s = { ...study([0, 1, 2]), entendreCandidates: [setCandidateState(reviewCandidate(cand(2)), 'accepted', dup, canon).candidate] };
    const song2 = changed(3, 'Keep the key in the drawer');
    const v = validatePoeticPictionStudy(s, song2);
    expect(v.errors.map((e) => e.code)).toEqual(expect.arrayContaining(['source-snapshot-stale', 'candidate-stale']));
    expect(validateCandidate(s.entendreCandidates[0], song2, s.sourceLines).map((i) => i.code)).toContain('candidate-stale');
    const r = revalidateSnapshot(s, song2);
    expect(r.problems).toEqual([]);
    expect(r.study.sourceSnapshot).toBe(sourceSnapshot(song2));
    expect(r.study.entendreCandidates![0].state).toBe('candidate'); // approval was against the old source
    expect(validatePoeticPictionStudy(r.study, song2).errors.map((e) => e.code)).not.toContain('source-snapshot-stale');
  });
  it('revalidation refuses when a selected line itself changed', () => {
    const s = study([0, 1, 2]);
    const song2 = changed(2, 'Run it up, run it up, I own the city');
    expect(revalidateSnapshot(s, song2).problems).toHaveLength(1);
    expect(validatePoeticPictionStudy(s, song2).errors.map((e) => e.code)).toEqual(expect.arrayContaining(['source-snapshot-stale', 'line-not-canonical']));
  });
});

describe('evidence for every reading', () => {
  it('missing SURFACE evidence blocks acceptance but drafts still save', async () => {
    const c = cand(0, 11, 'double_entendre', '');
    expect(validateCandidate(c, dup, canon).map((i) => i.code)).toContain('candidate-evidence');
    expect(validateCandidate(c, dup, canon).find((i) => i.code === 'candidate-evidence')!.message).toMatch(/Reading 1 \(surface\)/);
    expect(setCandidateState(reviewCandidate(c), 'accepted', dup, canon).blocked).toMatch(/evidence/);
    const s = { ...study([0]), entendreCandidates: [c] };
    const v = validatePoeticPictionStudy(s, dup, source);
    expect(v.errors.map((e) => e.code)).not.toContain('candidate-evidence'); // draft: warning, not a save blocker
    expect(v.warnings.map((e) => e.code)).toContain('candidate-evidence');
    const mem = new Map<string, string>();
    const store = createLocalStudyStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v2) => void mem.set(k, v2) });
    expect((await store.get((await store.save(s)).id))!.entendreCandidates![0].meanings[0].evidence).toBe('');
    const fixed = editCandidate(c, { meanings: [{ ...c.meanings[0], evidence: 'Chanted twice' }, c.meanings[1]] });
    expect(setCandidateState(reviewCandidate(fixed), 'accepted', dup, canon).candidate.state).toBe('accepted');
  });
  it('E3 requires evidence on all three readings', () => {
    const c = cand(0, 11, 'triple_entendre');
    const no3 = editCandidate(c, { meanings: c.meanings.map((m, i) => (i === 2 ? { ...m, evidence: ' ' } : m)) });
    expect(setCandidateState(reviewCandidate(no3), 'accepted', dup, canon).blocked).toMatch(/Reading 3 needs evidence/);
  });
  it('editing ANY reading\'s evidence voids the review', () => {
    const accepted = setCandidateState(reviewCandidate(cand(0, 11, 'triple_entendre')), 'accepted', dup, canon).candidate;
    expect(accepted.state).toBe('accepted');
    [0, 1, 2].forEach((i) => {
      const e = editCandidate(accepted, { meanings: accepted.meanings.map((m, j) => (j === i ? { ...m, evidence: m.evidence + ' (revised)' } : m)) });
      expect(e.review).toBeUndefined();
      expect(e.state).toBe('candidate');
    });
    const moved = editCandidate(accepted, { lineIndex: 2, lineId: 'd3', lineInSection: 2 });
    expect(moved.review).toBeUndefined();
  });
});

describe('original registry', () => {
  it('is the exact supplied bytes', () => {
    const buf = readFileSync(resolve(__dirname, '../../../data/poetic-pictionary-format-system-v1.json'));
    expect(buf.length).toBe(24174);
    expect(createHash('sha256').update(buf).digest('hex')).toBe('c9cc06111d30cea79a73fd10331d82ef63a39482a81caa3245804556ff4b2b81');
    expect(buf[buf.length - 1]).toBe(0x0a);
    expect(REGISTRY.schemaVersion).toBe('poetic-pictionary/format-system-v1.0');
    expect(REGISTRY.seriesName).toBe('Poetic Pictionary');
  });
  it('all eight formats: codes, allowed scopes, defaults, layers', () => {
    const t = Object.fromEntries(FORMATS.map((f) => [f.id, [f.code, f.default_scope, f.allowed_scopes, f.default_sequence, f.primary_layers, f.optional_layers]]));
    expect(t).toEqual({
      'bar-anatomy': ['BA', 'single-bar', ['single-bar', 'couplet'], 'read-first', ['figurative-language', 'images'], ['entendres', 'sound', 'connections', 'references']],
      'rhyme-map': ['RM', 'passage', ['single-bar', 'couplet', 'passage', 'verse'], 'layer-reveal', ['sound'], ['connections']],
      'meaning-layers': ['ML', 'single-bar', ['single-bar', 'couplet', 'passage'], 'layer-reveal', ['entendres', 'images'], ['figurative-language', 'references']],
      'bar-connections': ['BC', 'couplet', ['couplet', 'passage', 'verse'], 'layer-reveal', ['connections'], ['figurative-language', 'entendres', 'images', 'sound']],
      'reference-frame': ['RF', 'single-bar', ['single-bar', 'couplet', 'passage'], 'read-first', ['references', 'images'], ['figurative-language', 'entendres']],
      'verse-atlas': ['VA', 'passage', ['passage', 'verse'], 'layer-reveal', ['connections', 'figurative-language', 'images'], ['sound', 'entendres', 'references']],
      'guess-the-bar': ['GB', 'single-bar', ['single-bar', 'couplet'], 'picture-first', ['images'], ['figurative-language', 'entendres', 'connections']],
      'one-bar-two-pictures': ['TP', 'single-bar', ['single-bar', 'couplet'], 'read-first', ['images'], ['figurative-language', 'entendres']],
    });
    FORMATS.forEach((f) => {
      const s = applyFormat(createStudy({ episodeId: 'PP-001', songSlug: 'x', artist: 'a', song: 'b' }), f.id);
      expect([s.scopeId, s.sequenceId]).toEqual([f.default_scope, f.default_sequence]);
      expect(f.guardrails).toEqual([f.guardrail]);
    });
  });
});

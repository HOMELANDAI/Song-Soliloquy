import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { song } from './fixture';
import { flattenLyricLines } from '../anchors';
import { buildPoeticPictionSource, excerptSupport } from '../buildPoeticPictionSource';
import { applyFormat, createStudy } from '../studyFactory';
import { createLocalStudyStore, STUDY_STORAGE_KEY } from '../studyStore';
import { brandDisplay, BRAND_NAME } from '../branding';
import { publicSeriesTitle } from '../naming';
import {
  createCandidate, editCandidate, hasCurrentReview, occurrencesInLine, reviewCandidate, setCandidateState, validateCandidate,
} from '../entendreCandidates';
import { validatePoeticPictionStudy } from '../validatePoeticPictionStudy';
import { PoeticPictionPreview } from '../../../components/poetic-piction/PoeticPictionPreview';
import { CandidateEditor } from '../../../components/poetic-piction/CandidateEditor';
import { REGISTRY } from '../registry';
import { canonicalLines } from '../occurrence';
import type { PoeticPictionEntendreCandidate, PoeticPictionStudy } from '../types';

// A song whose stored analysis has NO entendres, with a phrase repeated in one line.
const bare: any = {
  ...song,
  entendres: [],
  lyrics: [{ section: 'Hook', lines: [{ id: 'h1', text: 'Run it up, run it up, I run the city' }, { id: 'h2', text: 'Bars on bars, I keep the bars' }] }],
};
const LINE = 'Run it up, run it up, I run the city';
const snapshot = JSON.stringify(bare);
const source = buildPoeticPictionSource(bare);
const REF0 = canonicalLines(bare)[0];
const REFS = [REF0];

function mlStudy(): PoeticPictionStudy {
  const s = applyFormat(createStudy({ episodeId: 'PP-002', songSlug: source.slug, artist: 'Drake', song: 'Test Song' }), 'meaning-layers');
  return { ...s, sourceLines: REFS, exactExcerpt: [LINE], unavailableLayers: ['images'] };
}
function filled(): PoeticPictionEntendreCandidate {
  const second = occurrencesInLine(LINE, 'run it up')[0];
  let c = createCandidate({ ...REF0, start: second, phrase: 'run it up' });
  c = editCandidate(c, { meanings: [{ meaning: 'Stack money', evidence: 'Repeated chant of accumulation' }, { meaning: 'Run a play', evidence: 'Sports framing in verse 2' }], confidence: 'low' });
  return c;
}

describe('branding layer', () => {
  it('keeps registry values, displays product name', () => {
    expect(REGISTRY.seriesName).toBe('Poetic Pictionary');
    expect(publicSeriesTitle('rhyme-map')).toBe('Poetic Pictionary / Rhyme Map');
    expect(brandDisplay(publicSeriesTitle('rhyme-map'))).toBe(`${BRAND_NAME} / Rhyme Map`);
  });
});

describe('manual candidates — model', () => {
  it('pins an exact occurrence (second "run it up", lowercase)', () => {
    expect(occurrencesInLine(LINE, 'run it up')).toEqual([11]);
    expect(occurrencesInLine(LINE, 'un it up')).toEqual([1, 12]);
    const c = filled();
    expect(LINE.slice(c.start, c.start + c.phrase.length)).toBe('run it up');
    expect(validateCandidate(c, bare, REFS)).toEqual([]);
    expect(validateCandidate({ ...c, start: 0 }, bare).map((i) => i.code)).toContain('candidate-anchor');
    expect(validateCandidate({ ...c, phrase: 'Run It Up' }, bare).map((i) => i.code)).toContain('candidate-anchor');
    expect(validateCandidate({ ...c, lineIndex: 1 }, bare).map((i) => i.code)).toContain('candidate-line');
  });
  it('defaults to candidate; E2/E3 counts enforced', () => {
    const c = createCandidate({ ...REF0, start: 0, phrase: 'Run' });
    expect(c.state).toBe('candidate');
    const e3 = editCandidate(filled(), { type: 'triple_entendre' });
    expect(e3.meanings).toHaveLength(3);
    expect(validateCandidate(e3, bare).map((i) => i.code)).toContain('candidate-meaning');
    expect(validateCandidate({ ...e3, meanings: e3.meanings.slice(0, 2) }, bare).map((i) => i.code)).toContain('candidate-e3-count');
  });
  it('requires explicit review + passing validation; confidence is not approval', () => {
    const c = filled();
    expect(setCandidateState(c, 'accepted', bare).blocked).toMatch(/Review/);
    const incomplete = reviewCandidate(editCandidate(c, { meanings: [{ meaning: '', evidence: '' }, c.meanings[1]] }));
    expect(setCandidateState(incomplete, 'accepted', bare).blocked).toMatch(/empty/);
    const high = editCandidate(c, { confidence: 'high' });
    expect(high.state).toBe('candidate');
    const ok = setCandidateState(reviewCandidate(c), 'accepted', bare, REFS);
    expect(ok.blocked).toBeUndefined();
    expect(ok.candidate.state).toBe('accepted');
    expect(setCandidateState(c, 'unresolved', bare).candidate.state).toBe('unresolved');
  });
  it('substantive edits void prior approval; state-only changes do not', () => {
    const accepted = setCandidateState(reviewCandidate(filled()), 'accepted', bare, REFS).candidate;
    for (const p of [{ confidence: 'high' as const }, { meanings: [{ meaning: 'x', evidence: 'e' }, accepted.meanings[1]] }, { start: 0, phrase: 'Run it up' }, { type: 'triple_entendre' as const }]) {
      const e = editCandidate(accepted, p);
      expect(e.state).toBe('candidate');
      expect(e.review).toBeUndefined();
      expect(e.reviewVoidedAt).toBeDefined();
    }
    const same = editCandidate(accepted, { confidence: accepted.confidence });
    expect(same.state).toBe('accepted');
    expect(hasCurrentReview(same)).toBe(true);
  });
});

describe('manual candidates — study validation', () => {
  it('counts as Meaning Layers content when analysis has no entendres', () => {
    const s = mlStudy();
    expect(validatePoeticPictionStudy(s, bare).errors.map((e) => e.code)).toContain('primary-layer-unsupported');
    const withC = { ...s, entendreCandidates: [filled()] };
    const v = validatePoeticPictionStudy(withC, bare);
    expect(v.errors.map((e) => e.code)).not.toContain('primary-layer-unsupported');
    expect(v.warnings.map((w) => w.code)).toContain('candidate-draft');
  });
  it('accepting a study leaves candidate states untouched; stale accepted candidate blocks', () => {
    const s = { ...mlStudy(), entendreCandidates: [filled()], state: 'accepted' as const };
    expect(validatePoeticPictionStudy(s, bare).canAccept).toBe(true);
    expect(s.entendreCandidates[0].state).toBe('candidate');
    const tampered = { ...s, entendreCandidates: [{ ...reviewCandidate(filled()), state: 'accepted' as const, confidence: 'high' as const }] };
    expect(validatePoeticPictionStudy(tampered, bare).errors.map((e) => e.code)).toContain('candidate-review-stale');
  });
});

describe('persistence', () => {
  it('saves and reloads candidates under the study key; song untouched', async () => {
    const mem = new Map<string, string>();
    const store = createLocalStudyStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) });
    const s = { ...mlStudy(), entendreCandidates: [reviewCandidate(filled())] };
    await store.save(s);
    const back = await store.get(s.id);
    expect([...mem.keys()]).toEqual([STUDY_STORAGE_KEY]);
    expect(back?.entendreCandidates?.[0]).toMatchObject({ phrase: 'run it up', start: 11, confidence: 'low', state: 'candidate' });
    expect(hasCurrentReview(back!.entendreCandidates![0])).toBe(true);
    expect(JSON.stringify(bare)).toBe(snapshot);
    expect(bare.entendres).toEqual([]);
    expect(flattenLyricLines(bare)[0]).toBe(LINE);
  });
});

describe('preview labels', () => {
  const render2 = (s: PoeticPictionStudy) =>
    render(<PoeticPictionPreview study={{ ...s, sequenceId: 'read-first' }} source={source} support={excerptSupport(source, s.exactExcerpt)} focusId={null} onFocus={() => {}} />).container;

  it('draft candidate is labelled on the board and the study shows draft status', () => {
    const el = render2({ ...mlStudy(), entendreCandidates: [filled()] });
    expect(el.querySelector('[data-candidate="candidate"]')).not.toBeNull();
    expect(el.textContent).toMatch(/candidate · creator proposal · not approved/i);
    expect(el.textContent).toContain('E2?');
    expect(el.querySelector('[data-draft]')?.textContent).toMatch(/1 unapproved candidate/);
    expect(el.textContent).toContain('Poetic Piction /');
    expect(el.textContent).not.toContain('Poetic Pictionary');
    expect(el.textContent).not.toContain('No entendre detections stored for this excerpt.');
    // lyric text unaltered, exact occurrence marked
    expect(el.querySelector('[data-spine]')?.textContent).toBe(LINE);
    expect(el.querySelector('[data-marks]')?.textContent).toBe('run it up');
  });
  it('accepted study still flags unapproved candidates', () => {
    const el = render2({ ...mlStudy(), state: 'accepted', entendreCandidates: [{ ...filled(), state: 'unresolved' }] });
    expect(el.querySelector('[data-draft]')?.textContent).toMatch(/unapproved candidate/);
    expect(el.textContent).not.toMatch(/Draft · study/);
  });
});

describe('CandidateEditor interaction', () => {
  it('Add candidate → pick occurrence → fill → review → accept; edit voids', () => {
    let study = mlStudy();
    const Harness = () => <CandidateEditor study={study} song={bare} onChange={(c) => { study = { ...study, entendreCandidates: c }; view.rerender(<MemoryRouter><Harness /></MemoryRouter>); }} />;
    const view = render(<MemoryRouter><Harness /></MemoryRouter>);
    fireEvent.click(screen.getByText('Add candidate'));
    const card = () => document.querySelector('[data-candidate-editor]') as HTMLElement;
    const words = within(card()).getAllByRole('button').filter((b) => b.textContent === 'run');
    fireEvent.click(words[0]);
    fireEvent.click(within(card()).getAllByRole('button').filter((b) => b.textContent === 'up,')[1], { shiftKey: true });
    expect(study.entendreCandidates![0]).toMatchObject({ start: 11, phrase: 'run it up,' });
    const inputs = card().querySelectorAll('input');
    fireEvent.change(inputs[0], { target: { value: 'Stack money' } });
    fireEvent.change(inputs[1], { target: { value: 'Chant of accumulation' } });
    fireEvent.change(inputs[2], { target: { value: 'Run a play' } });
    fireEvent.change(card().querySelectorAll('input')[3], { target: { value: 'Sports framing' } });
    fireEvent.click(within(card()).getByText('accepted'));
    expect(screen.getByRole('alert').textContent).toMatch(/Review/);
    expect(study.entendreCandidates![0].state).toBe('candidate');
    fireEvent.click(within(card()).getByText('Mark reviewed'));
    fireEvent.click(within(card()).getByText('accepted'));
    expect(study.entendreCandidates![0].state).toBe('accepted');
    fireEvent.click(within(card()).getByText('High'));
    expect(study.entendreCandidates![0].state).toBe('candidate');
    expect(within(card()).getByText('Prior review voided by edit')).toBeTruthy();
    expect(JSON.stringify(bare)).toBe(snapshot);
  });
});

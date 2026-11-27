import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { song } from './fixture';
import { exactLineExists, exactPhraseExistsInLine, flattenLyricLines, validAnnotationAnchor } from '../anchors';
import { buildPoeticPictionSource } from '../buildPoeticPictionSource';
import { FORMATS, getFormat, scopeAllowed } from '../registry';
import { createStudy, applyFormat, duplicateStudy } from '../studyFactory';
import { createLocalStudyStore, STUDY_STORAGE_KEY } from '../studyStore';
import { assetFilename, formatEpisodeId, nextEpisodeId, publicSeriesTitle, sourceCredit } from '../naming';
import { validatePoeticPictionStudy } from '../validatePoeticPictionStudy';
import { boardData, buildFrames, visibleLayers } from '../../../components/poetic-piction/board/boardModel';
import { PoeticPictionPreview } from '../../../components/poetic-piction/PoeticPictionPreview';
import { excerptSupport } from '../buildPoeticPictionSource';
import type { PoeticPictionStudy } from '../types';
import registry from '../../../data/poetic-pictionary-format-system-v1.json';

const L2 = 'Ice on my wrist like the winter in time';
const L4 = 'They watch the throne, I just keep the key';
const source = buildPoeticPictionSource(song);

function studyFor(formatId: PoeticPictionStudy['formatId'], lines: string[]): PoeticPictionStudy {
  const all = flattenLyricLines(song);
  const s = applyFormat(createStudy({ episodeId: 'PP-001', songSlug: source.slug, artist: 'Drake', song: 'Test Song' }), formatId);
  const refs = lines.map((line) => ({ section: 'Verse 1', line, lineIndex: all.indexOf(line) }));
  const sup = excerptSupport(source, lines);
  return { ...s, sourceLines: refs, exactExcerpt: lines, selectedFigurativeKeys: sup.figurative.map((f) => f.key), selectedEntendreKeys: sup.entendres.map((e) => e.key) };
}

describe('exact lyric anchoring', () => {
  it('reads string and {text} lines verbatim', () => {
    expect(flattenLyricLines(song)).toContain(L2);
    expect(flattenLyricLines(song)).toContain('Plain string line, the rain');
  });
  it('rejects normalized or near-miss lines', () => {
    expect(exactLineExists(song, L2)).toBe(true);
    expect(exactLineExists(song, L2.toLowerCase())).toBe(false);
    expect(exactLineExists(song, "I’m on the road, I can’t see the signs")).toBe(false); // curly apostrophes
  });
});

describe('phrase-in-line anchoring', () => {
  it('is case- and punctuation-exact', () => {
    expect(exactPhraseExistsInLine('like the winter', L2)).toBe(true);
    expect(exactPhraseExistsInLine('like THE winter', L2)).toBe(false);
    expect(exactPhraseExistsInLine('', L2)).toBe(false);
    expect(validAnnotationAnchor(song, 'Money talk', 'Money talk, I let it speak for me')).toBe(true);
  });
  it('read model excludes records that fail the anchor test', () => {
    expect(source.figurative.map((f) => f.phrase)).toEqual(['like the winter', 'Money talk']);
    expect(source.excluded.figurative).toBe(1);
  });
});

describe('registry + format/scope compatibility', () => {
  it('has exactly the eight formats', () => {
    expect(FORMATS.map((f) => f.id)).toEqual(['bar-anatomy', 'rhyme-map', 'meaning-layers', 'bar-connections', 'reference-frame', 'verse-atlas', 'guess-the-bar', 'one-bar-two-pictures']);
    expect(registry.visual_system.layers.map((l) => l.id)).toEqual(['sound', 'figurative-language', 'entendres', 'connections', 'references', 'images']);
  });
  it('enforces allowed scopes', () => {
    expect(scopeAllowed('verse-atlas', 'single-bar')).toBe(false);
    expect(scopeAllowed('verse-atlas', 'verse')).toBe(true);
    expect(scopeAllowed('one-bar-two-pictures', 'couplet')).toBe(true);
    expect(scopeAllowed('one-bar-two-pictures', 'passage')).toBe(false);
    const bad = { ...studyFor('verse-atlas', [L2, L4]), scopeId: 'single-bar' as const };
    expect(validatePoeticPictionStudy(bad, song).errors.map((e) => e.code)).toContain('scope-not-allowed');
  });
  it('applies registry defaults on format change', () => {
    const s = studyFor('meaning-layers', [L4]);
    const f = getFormat('meaning-layers')!;
    expect(s.scopeId).toBe(f.default_scope);
    expect(s.sequenceId).toBe(f.default_sequence);
    f.primary_layers.forEach((l) => expect(s.layerVisibility?.[l]).toBe(true));
    f.optional_layers.forEach((l) => expect(s.layerVisibility?.[l]).toBe(false));
  });
});

describe('Meaning Layers E2/E3 counts', () => {
  it('accepts an E2 with 2 readings, blocks an E3 with only 2', () => {
    const s = studyFor('meaning-layers', [L4]);
    const codes = validatePoeticPictionStudy(s, song).errors.map((e) => e.code);
    expect(codes).not.toContain('entendre-e2-count');
    expect(codes).toContain('entendre-e3-count');
    const onlyE2 = { ...s, selectedEntendreKeys: ['ent-0'] };
    expect(validatePoeticPictionStudy(onlyE2, song).errors.map((e) => e.code)).not.toContain('entendre-e3-count');
  });
});

describe('Rhyme Map provisional state', () => {
  it('blocks acceptance until audio verified', () => {
    const s = { ...studyFor('rhyme-map', [L2, 'Money talk, I let it speak for me']), soundSpans: [
      { id: 's1', line: L2, phrase: 'time', family: 'A', audioVerified: false },
      { id: 's2', line: 'Money talk, I let it speak for me', phrase: 'me', family: 'A', audioVerified: false },
    ] };
    const v = validatePoeticPictionStudy(s, song);
    expect(v.canAccept).toBe(false);
    expect(v.errors.map((e) => e.code)).toContain('rhyme-provisional');
    const ok = { ...s, soundSpans: s.soundSpans.map((x) => ({ ...x, audioVerified: true })) };
    expect(validatePoeticPictionStudy(ok, song).errors.map((e) => e.code)).not.toContain('rhyme-provisional');
  });
});

describe('Guess the Bar', () => {
  it('opening state hides the answer lyric', () => {
    const s = { ...studyFor('guess-the-bar', [L2]), imageModules: [{ id: 'i1', anchorLine: L2, anchorPhrase: 'Ice', interpretation: 'Frozen wrist', state: 'accepted' as const }] };
    const frames = buildFrames(s);
    expect(frames[0].revealed).toBe(false);
    const { container } = render(<PoeticPictionPreview study={s} source={source} support={excerptSupport(source, s.exactExcerpt)} focusId={null} onFocus={() => {}} />);
    expect(container.querySelector('[data-guess-state="opening"]')).not.toBeNull();
    expect(container.textContent).not.toContain(L2);
    expect(container.textContent).not.toContain('Drake - Test Song');
  });
  it('flags opening content that leaks the answer', () => {
    const s = { ...studyFor('guess-the-bar', [L2]), imageModules: [{ id: 'i1', anchorLine: L2, anchorPhrase: 'Ice', interpretation: `Clue: ${L2}`, state: 'accepted' as const }] };
    expect(validatePoeticPictionStudy(s, song).errors.map((e) => e.code)).toContain('guess-leak');
  });
});

describe('One Bar, Two Pictures', () => {
  it('two images never create an entendre', () => {
    const base = studyFor('one-bar-two-pictures', [L2]);
    const s = { ...base, imageModules: [
      { id: 'a', anchorLine: L2, anchorPhrase: 'Ice', interpretation: 'Diamonds', state: 'accepted' as const },
      { id: 'b', anchorLine: L2, anchorPhrase: 'Ice', interpretation: 'Frost', state: 'accepted' as const },
    ] };
    expect(s.selectedEntendreKeys).toEqual([]);
    const d = boardData(s, source, visibleLayers({ ...s, layerVisibility: { ...s.layerVisibility, entendres: true } }));
    expect(d.entendres).toHaveLength(0);
    expect(d.marks.filter((m) => m.kind === 'entendre')).toHaveLength(0);
  });
});

describe('study persistence', () => {
  it('stores studies under a separate key and never mutates the song', async () => {
    const mem = new Map<string, string>();
    const store = createLocalStudyStore({ getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) });
    const before = JSON.stringify(song);
    const s = studyFor('bar-anatomy', [L2]);
    await store.save(s);
    expect([...mem.keys()]).toEqual([STUDY_STORAGE_KEY]);
    expect(await store.list(source.slug)).toHaveLength(1);
    expect((await store.get(s.id))?.formatId).toBe('bar-anatomy');
    expect(JSON.stringify(song)).toBe(before);
    expect(song).not.toHaveProperty('poetic_piction');
    await store.remove(s.id);
    expect(await store.list()).toHaveLength(0);
  });
});

describe('naming', () => {
  it('follows registry naming', () => {
    expect(publicSeriesTitle('one-bar-two-pictures')).toBe('Poetic Pictionary / One Bar, Two Pictures');
    expect(sourceCredit('Drake', 'Test Song')).toBe('Drake - Test Song');
    expect(formatEpisodeId(7)).toBe('PP-007');
    expect(nextEpisodeId([{ episodeId: 'PP-001' }, { episodeId: 'PP-004' }])).toBe('PP-005');
    const s = { ...studyFor('bar-anatomy', [L2]), episodeId: 'PP-012', revision: 3, artist: 'Lil Wayne', song: "A Milli (Remix)" };
    expect(assetFilename(s)).toBe('pp-012-lil-wayne-a-milli-remix-ba-portrait-read-first-v03.png');
  });
  it('derivatives keep the episode id', () => {
    const s = studyFor('bar-anatomy', [L2]);
    const d = duplicateStudy(s);
    expect(d.episodeId).toBe(s.episodeId);
    expect(d.id).not.toBe(s.id);
  });
});

describe('responsive renderer smoke test', () => {
  const lines = [L2, L4];
  FORMATS.forEach((f) => {
    (['portrait', 'vertical', 'landscape'] as const).forEach((canvasId) => {
      (['static-board', 'carousel', 'motion', 'interactive'] as const).forEach((treatmentId) => {
        it(`${f.id} · ${canvasId} · ${treatmentId}`, () => {
          const ex = f.allowed_scopes.includes('couplet') || f.allowed_scopes.includes('passage') ? lines : [L2];
          const s = { ...studyFor(f.id, ex), canvasId, treatmentId, scopeId: f.allowed_scopes.includes('couplet') ? 'couplet' as const : f.default_scope };
          const { container } = render(<PoeticPictionPreview study={s} source={source} support={excerptSupport(source, ex)} focusId={null} onFocus={() => {}} />);
          const canvas = container.querySelector('[data-canvas]') as HTMLElement;
          expect(canvas).not.toBeNull();
          expect(canvas.dataset.canvas).toBe(canvasId);
        });
      });
    });
  });
});

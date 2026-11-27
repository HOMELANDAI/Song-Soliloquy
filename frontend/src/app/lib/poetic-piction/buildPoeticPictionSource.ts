// Poetic Piction read model.
// Consumes the already-resolved canonical Song Soliloquy record and exposes only
// supported evidence. It never generates detections, never infers intent, and
// never normalizes lyric text. Records that fail the exact-anchor test are
// excluded (and counted) rather than repaired.

import { indexedLyricLines, validAnnotationAnchor } from './anchors';

export type PoeticPictionSource = {
  artist: string;
  song: string;
  slug: string;
  lyrics: Array<{ section: string; lines: string[] }>;
  bars: Array<{
    key: string;
    bar: string;
    breakdown: string;
    deeperRead: string;
    technicalNotes: string;
    whyItHits: string;
    tags: string[];
    themes: string[];
    barType: string[];
    popCultureReferences: string[];
  }>;
  figurative: Array<{
    key: string;
    type: string;
    phrase: string;
    line: string;
    section: string;
    meaning: string;
    whyItWorks: string;
  }>;
  entendres: Array<{
    key: string;
    type: string;
    phrase: string;
    line: string;
    section: string;
    confidence: 'high' | 'medium' | 'low';
    meanings: Array<{ layer: number; meaning: string; evidence: string }>;
  }>;
  keyBars: Array<{
    key: string;
    bar: string;
    whyImportant: string;
    theme: string;
    classification: string[];
  }>;
  hottestBar?: {
    bar: string;
    score: number;
    whyItWins: string;
    surfaceMeaning: string;
    hiddenMeaning: string;
    technicalCraft: string;
  };
  /** Canonical records excluded because their exact anchor failed. */
  excluded: { figurative: number; entendres: number };
};

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function confidenceOf(v: unknown): 'high' | 'medium' | 'low' {
  const c = str(v).toLowerCase();
  if (c === 'high' || c === 'confirmed' || c === 'strong') return 'high';
  if (c === 'medium' || c === 'likely' || c === 'possible') return 'medium';
  return 'low';
}

export function buildPoeticPictionSource(song: any): PoeticPictionSource {
  const meta = song?.metadata ?? {};
  const indexed = indexedLyricLines(song);

  const lyrics: PoeticPictionSource['lyrics'] = Array.isArray(song?.lyrics)
    ? song.lyrics.map((section: any) => ({
        section: str(section?.section),
        lines: indexed.filter((l) => l.sectionRef === section).map((l) => l.line),
      }))
    : [];

  let excludedFig = 0;
  const figurative: PoeticPictionSource['figurative'] = [];
  arr(song?.figurative_language).forEach((f, i) => {
    const phrase = str(f?.phrase);
    const line = str(f?.line);
    if (!validAnnotationAnchor(song, phrase, line)) { excludedFig++; return; }
    figurative.push({
      key: `fig-${i}`,
      type: str(f?.type),
      phrase,
      line,
      section: str(f?.section),
      meaning: str(f?.meaning),
      whyItWorks: str(f?.why_it_works),
    });
  });

  let excludedEnt = 0;
  const entendres: PoeticPictionSource['entendres'] = [];
  arr(song?.entendres).forEach((e, i) => {
    const phrase = str(e?.phrase);
    const line = str(e?.line);
    if (!validAnnotationAnchor(song, phrase, line)) { excludedEnt++; return; }
    entendres.push({
      key: `ent-${i}`,
      type: str(e?.type),
      phrase,
      line,
      section: str(e?.section),
      confidence: confidenceOf(e?.confidence),
      meanings: arr(e?.meanings).map((m, li) =>
        typeof m === 'string'
          ? { layer: li + 1, meaning: m, evidence: '' }
          : { layer: typeof m?.layer_number === 'number' ? m.layer_number : li + 1, meaning: str(m?.meaning), evidence: str(m?.evidence) }
      ).filter((m) => m.meaning.length > 0),
    });
  });

  const bars = arr(song?.bar_analysis).map((b, i) => ({
    key: str(b?.id) || `bar-${i}`,
    bar: str(b?.bar),
    breakdown: str(b?.breakdown),
    deeperRead: str(b?.deeper_read),
    technicalNotes: str(b?.technical_notes),
    whyItHits: str(b?.why_it_hits),
    tags: strs(b?.tags),
    themes: strs(b?.themes),
    barType: strs(b?.bar_type),
    popCultureReferences: strs(b?.references),
  }));

  const keyBars = arr(song?.key_bars).map((k, i) => ({
    key: str(k?.id) || `kb-${i}`,
    bar: str(k?.bar),
    whyImportant: str(k?.why_important),
    theme: str(k?.theme),
    classification: strs(k?.classification),
  }));

  const hb = song?.hottest_bar;
  const hottestBar = hb && str(hb.bar)
    ? {
        bar: str(hb.bar),
        score: typeof hb.score === 'number' ? hb.score : 0,
        whyItWins: str(hb.why_it_wins),
        surfaceMeaning: str(hb.surface_meaning),
        hiddenMeaning: str(hb.hidden_meaning),
        technicalCraft: str(hb.technical_craft),
      }
    : undefined;

  return {
    artist: str(meta.artist) || str(song?.artist),
    song: str(meta.song) || str(song?.title),
    slug: str(song?.canonicalSlug) || str(song?.slug) || str(song?.id),
    lyrics,
    bars,
    figurative,
    entendres,
    keyBars,
    hottestBar,
    excluded: { figurative: excludedFig, entendres: excludedEnt },
  };
}

// ── Excerpt support (counts + matches for a set of exact selected lines) ──────

/** A bar/key-bar string "covers" a line when one contains the other verbatim. */
function covers(text: string, line: string): boolean {
  return text.length > 0 && line.length > 0 && (text.includes(line) || line.includes(text));
}

export type ExcerptSupport = {
  figurative: PoeticPictionSource['figurative'];
  entendres: PoeticPictionSource['entendres'];
  bars: PoeticPictionSource['bars'];
  keyBars: PoeticPictionSource['keyBars'];
  hottest: boolean;
  referenceStrings: Array<{ barKey: string; reference: string }>;
};

export function excerptSupport(source: PoeticPictionSource, lines: string[]): ExcerptSupport {
  const set = new Set(lines);
  const bars = source.bars.filter((b) => lines.some((l) => covers(b.bar, l)));
  return {
    figurative: source.figurative.filter((f) => set.has(f.line)),
    entendres: source.entendres.filter((e) => set.has(e.line)),
    bars,
    keyBars: source.keyBars.filter((k) => lines.some((l) => covers(k.bar, l))),
    hottest: !!source.hottestBar && lines.some((l) => covers(source.hottestBar!.bar, l)),
    referenceStrings: bars.flatMap((b) => b.popCultureReferences.map((reference) => ({ barKey: b.key, reference }))),
  };
}

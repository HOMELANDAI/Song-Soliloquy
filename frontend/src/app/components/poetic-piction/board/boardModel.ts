// Pure board model: frames (sequence), marks (annotation anchors), pagination.
import { getFormat } from '../../../lib/poetic-piction/registry';
import type { PoeticPictionSource, ExcerptSupport } from '../../../lib/poetic-piction/buildPoeticPictionSource';
import { entendreLevel } from '../../../lib/poetic-piction/validatePoeticPictionStudy';
import { resolveOccurrence, UNRESOLVED_MESSAGE, type Unresolved } from '../../../lib/poetic-piction/occurrence';
import type { PoeticPictionEntendreCandidate, PoeticPictionCanvasId, PoeticPictionLayerId, PoeticPictionStudy } from '../../../lib/poetic-piction/types';

export type Frame = {
  id: string;
  label: string;
  /** Lyric text visible in this frame. */
  lyric: boolean;
  /** Layers revealed in this frame (still filtered by study visibility). */
  layers: PoeticPictionLayerId[];
  /** Guess the Bar: answer revealed. */
  revealed: boolean;
  /** Seconds — used only by the Motion storyboard plan. */
  hold: number;
};

const ALL_LAYERS: PoeticPictionLayerId[] = ['sound', 'figurative-language', 'entendres', 'connections', 'references', 'images'];

export function visibleLayers(study: PoeticPictionStudy): PoeticPictionLayerId[] {
  return ALL_LAYERS.filter((l) => study.layerVisibility?.[l]);
}

export function buildFrames(study: PoeticPictionStudy): Frame[] {
  const on = visibleLayers(study);
  if (study.formatId === 'guess-the-bar') {
    return [
      { id: 'open', label: 'Opening — picture only', lyric: false, layers: ['images'], revealed: false, hold: 4 },
      { id: 'reveal', label: 'Reveal — the bar', lyric: true, layers: on, revealed: true, hold: 5 },
    ];
  }
  switch (study.sequenceId) {
    case 'picture-first':
      return [
        { id: 'picture', label: 'Picture', lyric: false, layers: ['images'], revealed: true, hold: 3 },
        { id: 'full', label: 'Lyric + annotations', lyric: true, layers: on, revealed: true, hold: 5 },
      ];
    case 'layer-reveal':
      return [
        { id: 'lyric', label: 'Lyric', lyric: true, layers: [], revealed: true, hold: 2.5 },
        ...on.map((l, i) => ({
          id: `layer-${l}`,
          label: `+ ${getLayerName(l)}`,
          lyric: true,
          layers: on.slice(0, i + 1),
          revealed: true,
          hold: 2,
        })),
      ];
    default:
      return [
        { id: 'read', label: 'Read the bar', lyric: true, layers: [], revealed: true, hold: 2.5 },
        { id: 'full', label: 'Annotated', lyric: true, layers: on, revealed: true, hold: 5 },
      ];
  }
}

function getLayerName(l: PoeticPictionLayerId) {
  return { sound: 'Sound', 'figurative-language': 'Figurative', entendres: 'Entendres', connections: 'Connections', references: 'References', images: 'Images' }[l];
}

export type MarkKind = 'figurative' | 'entendre' | 'sound' | 'reference' | 'image';
/** A highlight on ONE canonical line occurrence: lineIndex + UTF-16 start are always resolved. */
export type Mark = { id: string; kind: MarkKind; phrase: string; line: string; lineIndex: number; start: number; label: string; family?: string; draft?: boolean };
export type UnresolvedMark = { id: string; kind: MarkKind; phrase: string; reason: Unresolved['reason']; message: string };

const DEVICE_LABEL: Record<string, string> = {
  metaphor: 'Metaphor', simile: 'Simile', symbol: 'Symbol', symbolism: 'Symbol', personification: 'Personification', imagery: 'Imagery',
};
export function deviceLabel(type: string): string {
  const t = type.toLowerCase().replace(/[\s-]+/g, '_');
  return DEVICE_LABEL[t] ?? (type ? type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'Device');
}

export function entendreBadge(type: string): string {
  const lvl = entendreLevel(type);
  return lvl ? `E${lvl}` : 'E';
}

export type BoardData = {
  figurative: Array<PoeticPictionSource['figurative'][number] & { lineIndex: number; start: number }>;
  entendres: Array<PoeticPictionSource['entendres'][number] & { lineIndex: number; start: number }>;
  /** Manual candidates on excerpt lines (rejected excluded). Drafts are labelled. */
  candidates: PoeticPictionEntendreCandidate[];
  marks: Mark[];
  /** Anchors that could not be pinned to exactly one occurrence — never highlighted. */
  unresolved: UnresolvedMark[];
};

/** Resolve the study's selections against its excerpt occurrences; only unique exact anchors survive. */
export function boardData(study: PoeticPictionStudy, source: PoeticPictionSource, layers: PoeticPictionLayerId[]): BoardData {
  const refs = study.sourceLines;
  const has = (l: PoeticPictionLayerId) => layers.includes(l);
  const marks: Mark[] = [];
  const unresolved: UnresolvedMark[] = [];
  const resolve = (id: string, kind: MarkKind, a: { line: string; phrase: string; lineIndex?: number; start?: number }, flagged?: boolean) => {
    const r = flagged ? ({ ok: false, reason: refs.filter((x) => x.line === a.line).length > 1 ? 'ambiguous-line' : 'ambiguous-phrase' } as Unresolved) : resolveOccurrence(refs, a);
    if (r.ok) return r;
    // Lines outside the excerpt are simply off-board, not an anchoring fault.
    if (r.reason !== 'missing-line' || a.lineIndex !== undefined) unresolved.push({ id, kind, phrase: a.phrase, reason: r.reason, message: UNRESOLVED_MESSAGE[r.reason] });
    return null;
  };
  const inExcerpt = (line: string) => refs.some((r) => r.line === line);

  const figurative: BoardData['figurative'] = [];
  source.figurative.filter((f) => study.selectedFigurativeKeys.includes(f.key) && inExcerpt(f.line)).forEach((f) => {
    const r = resolve(f.key, 'figurative', { line: f.line, phrase: f.phrase, ...study.detectionOccurrences?.[f.key] });
    if (r) figurative.push({ ...f, lineIndex: r.lineIndex, start: r.start });
  });
  const entendres: BoardData['entendres'] = [];
  source.entendres.filter((e) => study.selectedEntendreKeys.includes(e.key) && inExcerpt(e.line)).forEach((e) => {
    const r = resolve(e.key, 'entendre', { line: e.line, phrase: e.phrase, ...study.detectionOccurrences?.[e.key] });
    if (r) entendres.push({ ...e, lineIndex: r.lineIndex, start: r.start });
  });
  if (has('figurative-language')) figurative.forEach((f) => marks.push({ id: f.key, kind: 'figurative', phrase: f.phrase, line: f.line, lineIndex: f.lineIndex, start: f.start, label: deviceLabel(f.type) }));
  if (has('entendres')) entendres.forEach((e) => marks.push({ id: e.key, kind: 'entendre', phrase: e.phrase, line: e.line, lineIndex: e.lineIndex, start: e.start, label: entendreBadge(e.type) }));

  const candidates = (study.entendreCandidates ?? []).filter((c) => c.state !== 'rejected' && refs.some((r) => r.lineIndex === c.lineIndex)).filter((c) =>
    !!resolve(c.id, 'entendre', { line: c.line, phrase: c.phrase, lineIndex: c.lineIndex, start: c.start }, c.anchorStatus === 'needs-reanchoring')
  );
  // Badge follows the declared type: an unapproved E3 renders "E3?", never "E2?".
  if (has('entendres')) candidates.forEach((c) => marks.push({ id: c.id, kind: 'entendre', phrase: c.phrase, line: c.line, lineIndex: c.lineIndex, start: c.start, label: `E${c.type === 'triple_entendre' ? 3 : 2}${c.state === 'accepted' ? '' : '?'}`, draft: c.state !== 'accepted' }));

  const add = (on: boolean, id: string, kind: MarkKind, a: { line: string; phrase: string; lineIndex?: number; start?: number; anchorStatus?: string }, label: string, family?: string) => {
    if (!on || !a.phrase) return;
    const r = resolve(id, kind, a, a.anchorStatus === 'needs-reanchoring');
    if (r) marks.push({ id, kind, phrase: a.phrase, line: a.line, lineIndex: r.lineIndex, start: r.start, label, family });
  };
  study.soundSpans.forEach((s) => add(has('sound'), s.id, 'sound', s, s.family, s.family));
  study.references.forEach((r) => add(has('references'), r.id, 'reference', r, 'REF'));
  study.imageModules.filter((m) => m.state !== 'rejected').forEach((m) => add(has('images'), m.id, 'image', { line: m.anchorLine, phrase: m.anchorPhrase, lineIndex: m.lineIndex, start: m.start, anchorStatus: m.anchorStatus }, m.label || 'Image'));
  return { figurative, entendres, candidates, marks, unresolved };
}

/** Canonical lineIndex for a connection endpoint — pinned index, else the unique text match. */
export function connectionEnd(study: PoeticPictionStudy, line: string, index?: number): number | null {
  if (index !== undefined) return study.sourceLines.some((r) => r.lineIndex === index && r.line === line) ? index : null;
  const m = study.sourceLines.filter((r) => r.line === line);
  return m.length === 1 ? m[0].lineIndex : null;
}

/** Lines per panel — long text moves to more panels instead of shrinking type. */
export function linesPerPanel(canvas: PoeticPictionCanvasId): number {
  return canvas === 'vertical' ? 14 : canvas === 'landscape' ? 7 : 9;
}

export function paginate<T>(items: T[], size: number): T[][] {
  if (items.length === 0) return [[]];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Lyric type size by line count — floors at 40px on the 1080/1920 canvas. */
export function lyricSize(lineCount: number, canvas: PoeticPictionCanvasId): number {
  const base = lineCount <= 1 ? 68 : lineCount === 2 ? 58 : lineCount <= 4 ? 50 : 42;
  return canvas === 'landscape' ? Math.max(40, base - 4) : base;
}

export type BoardProps = {
  study: PoeticPictionStudy;
  source: PoeticPictionSource;
  support: ExcerptSupport;
  frame: Frame;
  page: number;
  focusId: string | null;
  onFocus?: (id: string | null) => void;
  interactive: boolean;
};

export function formatName(id: string) {
  return getFormat(id)?.name ?? id;
}

/** Explicit gap markers between non-contiguous selected lines (source order kept). */
export function lineGaps(study: PoeticPictionStudy, offset = 0, count = study.sourceLines.length): Record<number, number> {
  const g: Record<number, number> = {};
  for (let i = Math.max(1, offset); i < offset + count; i++) {
    const d = study.sourceLines[i].lineIndex - study.sourceLines[i - 1].lineIndex - 1;
    if (d > 0) g[i - offset] = d;
  }
  return g;
}

export const CALLOUTS_PER_PANEL = 3;

export function barAnatomyCallouts(study: PoeticPictionStudy, source: PoeticPictionSource, layers: PoeticPictionLayerId[]) {
  const d = boardData(study, source, layers);
  return [
    ...d.figurative.filter(() => layers.includes('figurative-language')).map((f) => ({ id: f.key, kind: 'figurative' as const, f })),
    ...study.imageModules.filter((m) => m.state !== 'rejected' && layers.includes('images')).map((m) => ({ id: m.id, kind: 'image' as const, m })),
  ];
}

export function formatPageCount(study: PoeticPictionStudy, source: PoeticPictionSource): number {
  const n = study.exactExcerpt.length;
  switch (study.formatId) {
    case 'verse-atlas':
    case 'rhyme-map':
    case 'bar-connections':
      return Math.max(1, Math.ceil(n / linesPerPanel(study.canvasId)));
    case 'bar-anatomy':
      return Math.max(1, Math.ceil(barAnatomyCallouts(study, source, visibleLayers(study)).length / CALLOUTS_PER_PANEL));
    default:
      return 1;
  }
}

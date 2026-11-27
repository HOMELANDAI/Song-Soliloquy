// Poetic Piction — presentation-record types.
// A study is a SEPARATE record keyed to a canonical song-soliloquy/v1.1 song.
// Nothing here is ever written into canonical song JSON.

export type PoeticPictionFormatId =
  | 'bar-anatomy'
  | 'rhyme-map'
  | 'meaning-layers'
  | 'bar-connections'
  | 'reference-frame'
  | 'verse-atlas'
  | 'guess-the-bar'
  | 'one-bar-two-pictures';

export type PoeticPictionScopeId =
  | 'single-bar'
  | 'couplet'
  | 'passage'
  | 'verse';

export type PoeticPictionSequenceId =
  | 'read-first'
  | 'picture-first'
  | 'layer-reveal';

export type PoeticPictionTreatmentId =
  | 'static-board'
  | 'carousel'
  | 'motion'
  | 'interactive';

export type PoeticPictionCanvasId =
  | 'portrait'
  | 'vertical'
  | 'landscape';

export type PoeticPictionLayerId =
  | 'sound'
  | 'figurative-language'
  | 'entendres'
  | 'connections'
  | 'references'
  | 'images';

export type PoeticPictionStudyState =
  | 'candidate'
  | 'accepted'
  | 'rejected'
  | 'unresolved';

/**
 * One canonical line occurrence. lineIndex is the global source-order position;
 * the remaining identity fields disambiguate repeated text and repeated section
 * labels. Optional only so legacy studies still load (see migrateStudy).
 */
export type SourceLineRef = {
  section: string;
  line: string;
  lineIndex: number;
  /** Canonical lyric line id, when the stored song carries one. */
  lineId?: string;
  /** Index of the section in song.lyrics. */
  sectionIndex?: number;
  /** nth section with this same label (0-based) — e.g. the second "Hook". */
  sectionOccurrence?: number;
  /** Line position within its section (0-based). */
  lineInSection?: number;
};

/** Pinned occurrence: canonical lineIndex + UTF-16 start offset (see occurrence.ts). */
export type OccurrencePin = { lineIndex?: number; start?: number };
/** Set when a legacy anchor could not be resolved to exactly one occurrence. */
export type AnchorStatus = 'needs-reanchoring';

export type PoeticPictionSoundSpan = {
  id: string;
  line: string;
  phrase: string;
  family: 'A' | 'B' | 'C' | string;
  placement?: 'internal' | 'end' | 'multisyllabic' | 'other';
  audioVerified: boolean;
  note?: string;
} & OccurrencePin & { anchorStatus?: AnchorStatus };

export type PoeticPictionConnection = {
  id: string;
  type: 'setup-payoff' | 'continuation' | 'contrast' | 'callback';
  fromLine: string;
  toLine: string;
  explanation: string;
  state: PoeticPictionStudyState;
  /** Canonical lineIndex of each endpoint — text alone is ambiguous for repeated lines. */
  fromIndex?: number;
  toIndex?: number;
  anchorStatus?: AnchorStatus;
};

export type PoeticPictionReference = {
  id: string;
  phrase: string;
  line: string;
  label: string;
  /** FACTUAL CONTEXT */
  context: string;
  sourceNote?: string;
  verified: boolean;
  /** INTERPRETIVE CONNECTION — kept apart from factual context. */
  interpretation?: string;
} & OccurrencePin & { anchorStatus?: AnchorStatus };

export type PoeticPictionImageModule = {
  id: string;
  anchorPhrase: string;
  anchorLine: string;
  interpretation: string;
  imageUrl?: string;
  imagePrompt?: string;
  label?: string;
  state: PoeticPictionStudyState;
} & OccurrencePin & { anchorStatus?: AnchorStatus };

export type PoeticPictionStudy = {
  schemaVersion: 'poetic-pictionary/study-v1.0';
  id: string;
  episodeId: string;
  episodeTitle: string;
  songSlug: string;
  artist: string;
  song: string;
  formatId: PoeticPictionFormatId;
  scopeId: PoeticPictionScopeId;
  sequenceId: PoeticPictionSequenceId;
  treatmentId: PoeticPictionTreatmentId;
  canvasId: PoeticPictionCanvasId;
  sourceLines: SourceLineRef[];
  exactExcerpt: string[];
  selectedFigurativeKeys: string[];
  selectedEntendreKeys: string[];
  selectedBarKeys: string[];
  soundSpans: PoeticPictionSoundSpan[];
  connections: PoeticPictionConnection[];
  references: PoeticPictionReference[];
  imageModules: PoeticPictionImageModule[];
  synthesis?: string;
  state: PoeticPictionStudyState;
  createdAt: string;
  updatedAt: string;

  // ── Presentation-only extensions (optional, study-record only) ─────────────
  /** Layer visibility. A disabled layer hides visually but its data stays here. */
  layerVisibility?: Partial<Record<PoeticPictionLayerId, boolean>>;
  /** Primary layers the creator explicitly marked "unavailable" for this excerpt. */
  unavailableLayers?: PoeticPictionLayerId[];
  /** Asset revision, used by the filename generator. */
  revision?: number;
  /** Study this one was duplicated from (derivatives keep the episode ID). */
  derivedFrom?: string;
  /** Verse Atlas editorial zone labels (rendered outside the quotation). */
  zones?: Array<{ id: string; lineIndex: number; label: string }>;
  /** Upstream analysis issues spotted while building the visual — never auto-applied. */
  upstreamFlags?: string[];
  /** Creator-authored Meaning Layers candidates. Never written to analysis.entendres. */
  entendreCandidates?: PoeticPictionEntendreCandidate[];
  /** sourceSnapshot() of the song when the excerpt was last selected/revalidated. */
  sourceSnapshot?: string;
  /** Chosen occurrence for a stored detection whose line/phrase repeats in the excerpt. */
  detectionOccurrences?: Record<string, OccurrencePin>;
};

export type PoeticPictionConfidence = 'high' | 'medium' | 'low';

/** A manually proposed double/triple reading of one exact lyric occurrence. */
export type PoeticPictionEntendreCandidate = {
  id: string;
  type: 'double_entendre' | 'triple_entendre';
  /** Exact occurrence: lyric line index (flattened, source order) + character offset. */
  lineIndex: number;
  line: string;
  /** UTF-16 start offset of the phrase in `line`; end = start + phrase.length. */
  start: number;
  phrase: string;
  /** Positional identity of the target line (copied from the canonical line). */
  lineId?: string;
  sectionIndex?: number;
  sectionOccurrence?: number;
  lineInSection?: number;
  end?: number;
  offsets?: 'utf16';
  /** Source snapshot the anchor was taken against. */
  sourceSnapshot?: string;
  anchorStatus?: AnchorStatus;
  meanings: Array<{ meaning: string; evidence: string }>;
  /** The creator's confidence in the reading — NOT an approval. */
  confidence: PoeticPictionConfidence;
  /** Defaults to candidate. accepted requires a current review + passing validation. */
  state: PoeticPictionStudyState;
  /** Explicit review, bound to a fingerprint of the substantive content it approved. */
  review?: { reviewedAt: string; fingerprint: string; note?: string };
  /** Set when a substantive edit voided a prior review. */
  reviewVoidedAt?: string;
  createdAt: string;
  updatedAt: string;
};

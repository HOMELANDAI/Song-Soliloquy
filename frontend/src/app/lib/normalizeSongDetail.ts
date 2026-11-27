// ─────────────────────────────────────────────────────────────────────────────
// normalizeSongDetail — the read-model boundary for the Song Detail page.
//
// LAYERING (do not collapse these steps):
//
//   STORED RECORD                 ← may be canonical song-soliloquy/v1.1 OR an
//        ↓                          older record using legacy field names
//   legacy compatibility mapping  ← read canonical name first, fall back to the
//        ↓                          known legacy alias (READ-TIME only)
//   canonical read model          ← values keyed by their meaning, with a
//        ↓                          separate `analysisPresence` map recording
//        ↓                          which canonical fields ACTUALLY exist in the
//        ↓                          stored record (never fabricated)
//   safe empty UI defaults        ← empty arrays / blank objects so the UI can
//        ↓                          render, WITHOUT claiming the source had them
//   Song Detail components
//
// Hard rules honoured here:
//   • Never write legacy aliases back into canonical JSON — this is read-only.
//   • Never mark a field "present" merely because we supplied an empty default.
//     `analysisPresence` reflects the STORED record, so validation / export_status
//     downstream stays truthful and can tell NOT ANALYZED apart from
//     ANALYZED — NONE DETECTED.
//   • `meters` and `connections` are optional UI/application extensions — they do
//     NOT participate in v1.1 completeness and are not tracked in presence.
//   • No schema changes, no analysis regeneration, no Supabase/bridge changes.
//
// Canonical v1.1 fields and their legacy aliases:
//   song_context                 ← (derived from) metadata.* + notebook_pack.character_narrator_profile
//   song_context.narrator_profile← character_narrator_profile
//   hottest_bar.surface_meaning  ← (same)
//   raw_notes.first_impressions  ← (same)
//   notebooklm_source_pack       ← notebook_pack
//   notebooklm_questions         ← notebook_pack.questions
//   youtube_ready_angle          ← youtube_angle
//   figurative_language          ← (same)
//   entendres                    ← (same)
//   bar_analysis                 ← (same)
//   key_bars                     ← (same)
//   seo                          ← (same)
//   similar_songs                ← notebook_pack.similar_songs_or_comparison_points
// ─────────────────────────────────────────────────────────────────────────────

import type {
  HottestBar,
  Meters,
  NotebookPack,
  RawNotes,
  SongAnalysis,
  SongMetadata,
  YoutubeAngle,
} from "../data/types";

// ── Presence of the actual stored canonical analysis (source-derived) ─────────

export interface AnalysisPresence {
  song_context: boolean;
  raw_notes: boolean;
  bar_analysis: boolean;
  key_bars: boolean;
  hottest_bar: boolean;
  notebooklm_source_pack: boolean;
  notebooklm_questions: boolean;
  youtube_ready_angle: boolean;
  figurative_language: boolean;
  entendres: boolean;
  seo: boolean;
  similar_songs: boolean;
}

// ── Canonical similar_songs shape (v1.1) ──────────────────────────────────────

export type SimilarSong = {
  artist: string;
  song: string;
  why_it_compares: string;
};

// ── Wordplay is DERIVED (never a canonical top-level array) ───────────────────
// Its UI status is three-state because "no wordplay bars" is NOT the same as
// "the wordplay audit ran and found none". This type is read-model-only and is
// never part of song-soliloquy/v1.1.
export type WordplayAuditStatus = "unknown" | "detected" | "audited_none";

export type SongReadModel = SongAnalysis & {
  analysisPresence: AnalysisPresence;
  /** Canonical similar songs (objects), read canonical-first with a strict legacy guard. */
  similar_songs: SimilarSong[];
  /** UI-only: loose legacy NotebookLM comparison notes (strings). Never exported. */
  legacyComparisonPoints: string[];
  /** UI-only: bar_analysis entries tagged as wordplay. Never a canonical field. */
  wordplayBars: any[];
  /** UI-only: three-state wordplay audit status. Never a canonical field. */
  wordplayStatus: WordplayAuditStatus;
};

// ── Small readers ─────────────────────────────────────────────────────────────

function arr<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function isObj(value: unknown): value is Record<string, any> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** True if `source` actually carries a defined value under ANY of the given keys. */
function hasKey(source: Record<string, any>, ...keys: string[]): boolean {
  return keys.some((k) => k in source && source[k] !== undefined && source[k] !== null);
}

/** Prefer the canonical field, else the legacy alias; undefined if neither exists. */
function pick(source: Record<string, any>, canonical: string, legacy?: string): any {
  if (canonical in source && source[canonical] != null) return source[canonical];
  if (legacy && legacy in source && source[legacy] != null) return source[legacy];
  return undefined;
}

// ── similar_songs (canonical-first, strict legacy coercion) ───────────────────

function isCanonicalSimilarSong(value: unknown): value is SimilarSong {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.artist === "string" &&
    typeof item.song === "string" &&
    typeof item.why_it_compares === "string"
  );
}

/**
 * Read canonical `similar_songs` first. Only fall back to the legacy
 * `notebook_pack.similar_songs_or_comparison_points` when EVERY legacy entry
 * already matches the canonical SimilarSong object shape. Loose comparison
 * NOTES (strings) are NOT canonical similar songs and are never coerced.
 */
function normalizeSimilarSongs(source: any): SimilarSong[] {
  if (Array.isArray(source?.similar_songs)) {
    return source.similar_songs.filter(isCanonicalSimilarSong);
  }

  const legacy = source?.notebook_pack?.similar_songs_or_comparison_points;
  if (Array.isArray(legacy) && legacy.length > 0 && legacy.every(isCanonicalSimilarSong)) {
    return legacy as SimilarSong[];
  }

  return [];
}

/** UI-only: preserve loose legacy comparison notes (strings) for old records. */
function getLegacyComparisonPoints(source: any): string[] {
  const legacy = source?.notebook_pack?.similar_songs_or_comparison_points;
  if (!Array.isArray(legacy)) return [];
  return legacy.filter((item): item is string => typeof item === "string");
}

// ── wordplay derivation + audit provenance ────────────────────────────────────

/** bar_analysis entries explicitly tagged "wordplay" (tags or bar_type). */
function getWordplayBars(barAnalysis: any[]): any[] {
  if (!Array.isArray(barAnalysis)) return [];
  return barAnalysis.filter((entry) => {
    const values = [
      ...(Array.isArray(entry?.tags) ? entry.tags : []),
      ...(Array.isArray(entry?.bar_type) ? entry.bar_type : []),
    ];
    return values.some(
      (value) => typeof value === "string" && value.toLowerCase() === "wordplay"
    );
  });
}

/**
 * Whether the stored record carries EXPLICIT evidence that the dedicated
 * language/wordplay audit was run. A populated bar_analysis alone does NOT prove
 * this. We only trust `language_audit === true` if the record actually persists
 * it; when absent this returns false rather than falsely claiming an old record
 * was audited. (No provenance fields are invented or persisted here.)
 */
function hasExplicitLanguageAuditEvidence(source: any): boolean {
  return source?.language_audit === true;
}

// ── Empty read defaults (UI-safe; NOT evidence of presence) ───────────────────

const EMPTY_METADATA: SongMetadata = {
  artist: "",
  song: "",
  producer: "",
  project: "",
  release_date: "",
  featured_artists: [],
  track_number: "",
  overall_mood: "",
  main_themes: [],
  narrative_perspective: "",
};

const EMPTY_RAW_NOTES: RawNotes = {
  first_impressions: [],
  major_themes: [],
  possible_title_ideas: [],
  recurring_motifs: [],
  best_discussion_points: [],
  strongest_quotables: [],
  questions_the_song_raises: [],
  possible_visual_ideas: [],
  possible_b_roll_ideas: [],
  related_songs_artists_themes: [],
};

const EMPTY_HOTTEST_BAR: HottestBar = {
  bar: "",
  score: 0,
  why_it_wins: "",
  surface_meaning: "",
  hidden_meaning: "",
  technical_craft: "",
  viewer_reaction_potential: "",
  youtube_discussion_value: "",
};

const EMPTY_NOTEBOOK_PACK: NotebookPack = {
  character_narrator_profile: "",
  vocabulary_glossary: [],
  cultural_references: [],
  similar_songs_or_comparison_points: [],
  questions: [],
  podcast_discussion_prompts: [],
};

const EMPTY_YOUTUBE_ANGLE: YoutubeAngle = {
  best_youtube_title: "",
  alternate_titles: [],
  hook_opening_line: "",
  main_thesis: "",
  three_strongest_talking_points: [],
  best_quote_to_open_with: "",
  best_quote_to_end_with: "",
  suggested_thumbnail_text: [],
};

const EMPTY_METERS: Meters = {
  emotional_weight: 0,
  technical_density: 0,
  cultural_reference_density: 0,
  storytelling_clarity: 0,
  rewind_factor: 0,
};

// ── Read-model construction ─────────────────────────────────────────────────

/**
 * Build a UI-safe canonical read model from a stored record (canonical OR
 * legacy), without mutating or "upgrading" the stored record.
 */
export function normalizeSongDetail<T extends Partial<SongAnalysis>>(
  song: T
): T & SongReadModel {
  const s = (song ?? {}) as Record<string, any>;

  // ── Presence: computed ONLY from what the stored record actually contains ──
  const canonicalCtx = isObj(s.song_context) ? s.song_context : undefined;
  const legacyPack = isObj(s.notebook_pack) ? s.notebook_pack : undefined;
  const canonicalPack = isObj(s.notebooklm_source_pack) ? s.notebooklm_source_pack : undefined;

  const analysisPresence: AnalysisPresence = {
    song_context:
      hasKey(s, "song_context") ||
      // legacy song-context signal: narrator profile lived on the notebook pack
      Boolean(legacyPack && "character_narrator_profile" in legacyPack),
    raw_notes: hasKey(s, "raw_notes"),
    bar_analysis: hasKey(s, "bar_analysis"),
    key_bars: hasKey(s, "key_bars"),
    hottest_bar: hasKey(s, "hottest_bar"),
    notebooklm_source_pack: hasKey(s, "notebooklm_source_pack", "notebook_pack"),
    notebooklm_questions:
      hasKey(s, "notebooklm_questions") ||
      Boolean((canonicalPack && "questions" in canonicalPack) || (legacyPack && "questions" in legacyPack)),
    youtube_ready_angle: hasKey(s, "youtube_ready_angle", "youtube_angle"),
    figurative_language: hasKey(s, "figurative_language"),
    entendres: hasKey(s, "entendres"),
    seo: hasKey(s, "seo"),
    // Canonical presence: only the canonical top-level field counts. Legacy
    // comparison notes are surfaced separately as legacyComparisonPoints.
    similar_songs: Object.prototype.hasOwnProperty.call(s, "similar_songs"),
  };

  // ── metadata (song_context bleeds overall_mood / themes / perspective) ──────
  const rawMeta = isObj(s.metadata) ? s.metadata : {};
  const metadata: SongMetadata = {
    ...EMPTY_METADATA,
    ...rawMeta,
    featured_artists: arr(rawMeta.featured_artists),
    main_themes: arr(rawMeta.main_themes ?? canonicalCtx?.main_themes),
    overall_mood: str(rawMeta.overall_mood ?? canonicalCtx?.overall_mood),
    narrative_perspective: str(
      rawMeta.narrative_perspective ?? canonicalCtx?.narrative_perspective
    ),
  };

  // ── notebook pack (canonical notebooklm_source_pack ← legacy notebook_pack) ─
  const srcPack = pick(s, "notebooklm_source_pack", "notebook_pack");
  const packObj = isObj(srcPack) ? srcPack : {};
  const notebook_pack: NotebookPack = {
    ...EMPTY_NOTEBOOK_PACK,
    ...packObj,
    // narrator_profile is canonical on song_context; keep component field fed
    character_narrator_profile: str(
      packObj.character_narrator_profile ?? canonicalCtx?.narrator_profile
    ),
    vocabulary_glossary: arr(packObj.vocabulary_glossary),
    cultural_references: arr(packObj.cultural_references),
    // Only loose legacy comparison NOTES (strings) live here — canonical
    // similar_songs objects are exposed via the top-level similar_songs field.
    similar_songs_or_comparison_points: getLegacyComparisonPoints(s),
    questions: arr(s.notebooklm_questions ?? packObj.questions),
    podcast_discussion_prompts: arr(packObj.podcast_discussion_prompts),
  };

  // ── youtube angle (canonical youtube_ready_angle ← legacy youtube_angle) ────
  const srcYt = pick(s, "youtube_ready_angle", "youtube_angle");
  const ytObj = isObj(srcYt) ? srcYt : {};
  const youtube_angle: YoutubeAngle = {
    ...EMPTY_YOUTUBE_ANGLE,
    ...ytObj,
    alternate_titles: arr(ytObj.alternate_titles),
    three_strongest_talking_points: arr(ytObj.three_strongest_talking_points),
    suggested_thumbnail_text: arr(ytObj.suggested_thumbnail_text),
  };

  // ── hottest bar / raw notes ─────────────────────────────────────────────────
  const rawHot = isObj(s.hottest_bar) ? s.hottest_bar : {};
  const hottest_bar: HottestBar = {
    ...EMPTY_HOTTEST_BAR,
    ...rawHot,
    score: num(rawHot.score),
  };

  const rawNotes = isObj(s.raw_notes) ? s.raw_notes : {};
  const raw_notes: RawNotes = { ...EMPTY_RAW_NOTES, ...rawNotes };
  // Guarantee every note bucket is an array.
  (Object.keys(EMPTY_RAW_NOTES) as (keyof RawNotes)[]).forEach((k) => {
    raw_notes[k] = arr((rawNotes as any)[k]);
  });

  // ── similar songs (canonical) + legacy comparison notes (UI-only) ───────────
  const similar_songs = normalizeSimilarSongs(s);
  const legacyComparisonPoints = getLegacyComparisonPoints(s);

  // ── wordplay (derived; three-state audit status) ────────────────────────────
  const bar_analysis = arr(s.bar_analysis);
  const wordplayBars = getWordplayBars(bar_analysis);
  const wordplayStatus: WordplayAuditStatus =
    wordplayBars.length > 0
      ? "detected"
      : hasExplicitLanguageAuditEvidence(s)
      ? "audited_none"
      : "unknown";

  return {
    ...(song as any),
    id: str(s.id),
    uploaded_at: str(s.uploaded_at),
    metadata,
    lyrics: arr(s.lyrics),
    bar_analysis,
    raw_notes,
    key_bars: arr(s.key_bars),
    hottest_bar,
    notebook_pack,
    youtube_angle,
    // Canonical language arrays — safe defaults, presence tracked separately.
    figurative_language: arr(s.figurative_language),
    entendres: arr(s.entendres),
    // Canonical similar songs (objects only).
    similar_songs,
    // Optional UI/application extensions — not part of v1.1 completeness.
    meters: { ...EMPTY_METERS, ...(isObj(s.meters) ? s.meters : {}) },
    connections: arr(s.connections),
    // ── Read-model-only fields (never exported / never count toward completeness) ──
    analysisPresence,
    legacyComparisonPoints,
    wordplayBars,
    wordplayStatus,
  } as T & SongReadModel;
}

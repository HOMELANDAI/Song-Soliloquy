/**
 * Song Soliloquy upload parser — v3.3 Full-Content Edition.
 *
 * Priority order:
 *  1. Structured ```song-soliloquy-json``` / ```ssol-json``` block
 *  2. <!-- SONG_SOLILOQUY_JSON_START --> HTML comment block
 *  3. Markdown heading extraction (legacy)
 *  4. Metadata-only fallback (with warnings)
 *
 * RULE: uploaded songs never receive demo/placeholder content.
 *       Empty arrays/nulls + parser warnings = the only safe fallback.
 */

import type { StoredSong } from "./songTypes";
import type {
  SongMetadata, LyricSection, BarAnalysis, KeyBar, HottestBar,
  RawNotes, NotebookPack, YoutubeAngle, Meters,
} from "../data/types";
import { getCanonicalSongSlug } from "./songSlug";
import { extractSongMetadata } from "./songMetadataExtractor";
import { finalizeStoredSong } from "./uploadedSongStore";
import { hashText, hashLyrics, hashBarAnalysis, validateUploadedSongContent } from "./contentIntegrity";
import {
  extractLyricsFromText,
  extractBarAnalysisFromText,
  extractKeyBarsFromText,
  extractHottestBarFromText,
  extractRawNotesFromText,
  extractNotebookPackFromText,
  extractYoutubeAngleFromText,
} from "./markdownExtractors";

export const PARSE_STAGES = [
  "Metadata",
  "Lyrics",
  "Bar analysis",
  "Key bars",
  "Hottest bar",
  "NotebookLM pack",
  "YouTube angle",
] as const;

// ── ParseResult returned to the Upload preview ────────────────────────────────

export interface ParseResult {
  song: StoredSong;
  parseSource: "structured-json" | "markdown" | "metadata-only";
  lyricsLinesDetected: number;
  barAnalysisCardsDetected: number;
  keyBarsDetected: number;
  hottestBarDetected: boolean;
  notebookLMSectionsDetected: number;
  youtubeAngleDetected: boolean;
  /**
   * True only when ALL four core fields are present:
   * lyricsLines > 0, barCards > 0, keyBars > 0, hottestBar detected.
   */
  hasCompleteContent: boolean;
  // ── File + payload meta ───────────────────────────────────────────────────
  fileExtension: string;
  structuredPayloadFound: boolean;
  structuredPayloadComplete: boolean;
  structuredPayloadMissingFields: string[];
  schemaVersion: string | null;
  // ── Diagnostics ──────────────────────────────────────────────────────────
  detectedLyricsHeading: string | null;
  lyricsSectionStartLine: number;
  lyricsSectionEndLine: number;
  rejectedLyricCandidates: string[];
  rejectedLyricsWithReasons: Array<{ lineNumber: number; text: string; rule: string }>;
  acceptedLyricLines: number;
  firstFiveAcceptedLines: string[];
  detectedBarAnalysisHeading: string | null;
  barAnalysisSectionStartLine: number;
  barAnalysisSectionEndLine: number;
  barLabelsFoundCount: number;
  breakdownLabelsFoundCount: number;
  firstThreeDetectedBars: string[];
  barExtractionMode: string;
  barHeadingsFound: number;
}

// ── Empty defaults (never demo) ───────────────────────────────────────────────

function emptyMetadata(o: Partial<SongMetadata> = {}): SongMetadata {
  return {
    artist: "", song: "", producer: "", project: "",
    release_date: "", featured_artists: [], track_number: "",
    overall_mood: "", main_themes: [], narrative_perspective: "",
    ...o,
  };
}
function emptyRawNotes(): RawNotes {
  return {
    first_impressions: [], major_themes: [], possible_title_ideas: [],
    recurring_motifs: [], best_discussion_points: [], strongest_quotables: [],
    questions_the_song_raises: [], possible_visual_ideas: [],
    possible_b_roll_ideas: [], related_songs_artists_themes: [],
  };
}
function emptyNotebookPack(): NotebookPack {
  return {
    character_narrator_profile: "",
    vocabulary_glossary: [], cultural_references: [],
    similar_songs_or_comparison_points: [], questions: [],
    podcast_discussion_prompts: [],
  };
}
function emptyYoutubeAngle(): YoutubeAngle {
  return {
    best_youtube_title: "", alternate_titles: [],
    hook_opening_line: "", main_thesis: "",
    three_strongest_talking_points: [],
    best_quote_to_open_with: "", best_quote_to_end_with: "",
    suggested_thumbnail_text: [],
  };
}
function emptyHottestBar(): HottestBar {
  return {
    bar: "", score: 0, why_it_wins: "",
    surface_meaning: "", hidden_meaning: "", technical_craft: "",
    viewer_reaction_potential: "", youtube_discussion_value: "",
  };
}
function emptyMeters(): Meters {
  return { emotional_weight: 0, technical_density: 0, cultural_reference_density: 0, storytelling_clarity: 0, rewind_factor: 0 };
}

// ── Structured payload completeness validation ────────────────────────────────

interface PayloadCompleteness {
  isComplete: boolean;
  missingFields: string[];
}

function validatePayloadCompleteness(payload: Record<string, any>): PayloadCompleteness {
  const missing: string[] = [];
  if (!Array.isArray(payload.lyrics)       || payload.lyrics.length       === 0) missing.push("lyrics");
  if (!Array.isArray(payload.bar_analysis) || payload.bar_analysis.length === 0) missing.push("bar_analysis");
  if (!Array.isArray(payload.key_bars)     || payload.key_bars.length     === 0) missing.push("key_bars");
  if (!payload.hottest_bar?.bar && !payload.hottest_bar?.bar_quote)              missing.push("hottest_bar");
  const hasNB = payload.notebooklm_source_pack ||
    (Array.isArray(payload.notebooklm_questions) && payload.notebooklm_questions.length > 0);
  if (!hasNB) missing.push("notebooklm");
  const hasYT = payload.youtube_ready_angle?.best_youtube_title ||
    payload.youtube_angle?.best_youtube_title;
  if (!hasYT) missing.push("youtube_ready_angle");
  return { isComplete: missing.length === 0, missingFields: missing };
}

// ── Priority 1 & 2: Structured JSON block ─────────────────────────────────────
//
// Covers:  ```song-soliloquy-json  ```ssol-json  <!-- ...JSON_START -->
//   AND plain-text variants used in .txt exports:
//          SONG_SOLILOQUY_JSON_START  ...  SONG_SOLILOQUY_JSON_END

const STRUCTURED_BLOCK_RES = [
  // Fenced code block: ```song-soliloquy-json  or  ```ssol-json
  /```(?:song-soliloquy-json|ssol-json)[ \t]*[\r\n]+([\s\S]*?)[\r\n]+```/i,
  // HTML comment wrapper
  /<!--\s*SONG_SOLILOQUY_JSON_START\s*-->\s*([\s\S]*?)\s*<!--\s*SONG_SOLILOQUY_JSON_END\s*-->/i,
  // Plain-text markers (common in .txt exports — no backticks or HTML)
  /^SONG_SOLILOQUY_JSON_START[ \t]*[\r\n]+([\s\S]*?)[\r\n]+SONG_SOLILOQUY_JSON_END/im,
  // ssol-json plain marker
  /^ssol-json[ \t]*[\r\n]+([\s\S]*?)[\r\n]+end-ssol-json/im,
];

const SUPPORTED_SCHEMAS = new Set(["song-soliloquy/v1"]);

interface StructuredPayloadResult {
  payload: Record<string, any>;
  schemaVersion: string | null;
  completeness: PayloadCompleteness;
  warning?: string;
}

function extractStructuredPayload(rawText: string): StructuredPayloadResult | null {
  // Normalise line endings before matching
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  for (const re of STRUCTURED_BLOCK_RES) {
    const m = normalized.match(re);
    if (!m) continue;
    let raw = m[1].trim();
    // Remove any leading/trailing backtick lines that snuck in
    raw = raw.replace(/^```[^\n]*\n?/, "").replace(/\n?```$/, "").trim();
    try {
      const payload = JSON.parse(raw);
      if (!payload || typeof payload !== "object") continue;

      const sv = payload.schema_version ?? null;

      const completeness = validatePayloadCompleteness(payload);

      // Unsupported schema version
      if (sv && !SUPPORTED_SCHEMAS.has(sv)) {
        return {
          payload, schemaVersion: sv, completeness,
          warning: `Unsupported schema version "${sv}". Expected "song-soliloquy/v1". Attempting to parse anyway.`,
        };
      }

      // Missing schema_version — warn but proceed
      if (!sv) {
        const looks = payload.metadata || payload.bar_analysis || payload.lyrics;
        if (!looks) continue;
        return {
          payload, schemaVersion: null, completeness,
          warning: 'No schema_version in structured payload. Add "schema_version":"song-soliloquy/v1" for best results.',
        };
      }

      // Complete payload with valid schema
      if (!completeness.isComplete) {
        return {
          payload, schemaVersion: sv, completeness,
          warning: `Structured payload detected but incomplete. Missing: ${completeness.missingFields.join(", ")}.`,
        };
      }

      return { payload, schemaVersion: sv, completeness };
    } catch {
      // malformed JSON → fall through to next pattern
    }
  }
  return null;
}

// ── Priority 3: Markdown section extraction ───────────────────────────────────

interface AllSections {
  lyrics: LyricSection[]; bars: BarAnalysis[]; keyBars: KeyBar[];
  hottestBar: HottestBar | null; rawNotes: RawNotes; notebookPack: NotebookPack;
  youtubeAngle: YoutubeAngle | null; warnings: string[];
  lyricsResult: ReturnType<typeof extractLyricsFromText>;
  barResult: ReturnType<typeof extractBarAnalysisFromText>;
}

function extractAllSections(rawText: string): AllSections {
  const warnings: string[] = [];
  const lyricsResult = extractLyricsFromText(rawText);
  const lyrics = lyricsResult.sections;
  warnings.push(...lyricsResult.warnings);
  const barResult = extractBarAnalysisFromText(rawText);
  const bars = barResult.bars;
  warnings.push(...barResult.warnings);
  const { keyBars, warnings: kw } = extractKeyBarsFromText(rawText);
  warnings.push(...kw);
  const { hottestBar, warnings: hw } = extractHottestBarFromText(rawText);
  warnings.push(...hw);
  const rawNotes    = extractRawNotesFromText(rawText);
  const notebookPack= extractNotebookPackFromText(rawText);
  const youtubeAngle= extractYoutubeAngleFromText(rawText);
  return { lyrics, bars, keyBars, hottestBar, rawNotes, notebookPack, youtubeAngle, warnings, lyricsResult, barResult };
}

// ── StoredSong builder ────────────────────────────────────────────────────────

function buildRecord(opts: {
  artist: string; title: string; suggestedSlug?: string;
  filenameBase: string; sourceFilename: string; rawMarkdown: string;
  metadataRaw: Record<string, string> | Partial<SongMetadata>;
  lyrics: LyricSection[]; bars: BarAnalysis[]; keyBars: KeyBar[];
  hottestBar: HottestBar | null; rawNotes: RawNotes;
  notebookPack: NotebookPack; youtubeAngle: YoutubeAngle | null;
  warnings: string[];
}): StoredSong {
  const {
    artist, title, suggestedSlug, filenameBase, sourceFilename, rawMarkdown,
    metadataRaw, lyrics, bars, keyBars, hottestBar, rawNotes, notebookPack, youtubeAngle, warnings,
  } = opts;

  const canonicalSlug = getCanonicalSongSlug({
    artist: artist || undefined, title: title || undefined,
    suggestedSlug: suggestedSlug || undefined, filename: filenameBase,
  });
  const now = new Date().toISOString();

  const parseStatus: "complete" | "partial" | "metadata_only" | "failed" =
    lyrics.length > 0 && bars.length > 0 ? "complete"
    : lyrics.length > 0 || bars.length > 0 ? "partial"
    : (artist || title) ? "metadata_only"
    : "failed";

  const rawMarkdownHash = rawMarkdown ? hashText(rawMarkdown) : "";
  const lyricsHash      = hashLyrics(lyrics);
  const barAnalysisHash = hashBarAnalysis(bars);
  const contentHash     = hashText(`${lyricsHash}:${barAnalysisHash}:${artist}:${title}`);

  const metadata = emptyMetadata({
    artist: artist || "",
    song: title || "",
    producer:               (metadataRaw as any).producer ?? "",
    project:                (metadataRaw as any).project ?? "",
    release_date:           (metadataRaw as any).release_date ?? "",
    overall_mood:           (metadataRaw as any).overall_mood ?? "",
    narrative_perspective:  (metadataRaw as any).narrative_perspective ?? "",
    main_themes: Array.isArray((metadataRaw as any).main_themes)
      ? (metadataRaw as any).main_themes
      : [],
    ...(suggestedSlug && { suggested_url_slug: suggestedSlug }),
  });

  const draft: StoredSong = {
    id: canonicalSlug, slug: canonicalSlug, canonicalSlug,
    slug_aliases: [], slugAliases: [], locators: [],
    title: title || "", artist: artist || "",
    sourceFilename, sourceFilenameSlug: filenameBase, importSlug: filenameBase,
    rawMarkdown, rawMarkdownHash, lyricsHash, barAnalysisHash, contentHash,
    parserWarnings: warnings, parseStatus, isDemo: false,
    uploaded_at: now.slice(0, 10), createdAt: now, updatedAt: now,
    publication_status: "draft",
    status: "published", visibility: "public",
    isPinned: false, sortOrder: null, archivedAt: null, deletedAt: null,
    replacedById: null, previousVersionIds: [], adminNotes: null,
    metadata,
    lyrics,
    bar_analysis: bars,
    key_bars: keyBars,
    hottest_bar: hottestBar ?? emptyHottestBar(),
    raw_notes: rawNotes,
    notebook_pack: notebookPack,
    youtube_angle: youtubeAngle ?? emptyYoutubeAngle(),
    meters: emptyMeters(),
    connections: [],
  };

  const integrityWarnings = validateUploadedSongContent(draft);
  draft.parserWarnings = [...warnings, ...integrityWarnings];

  return finalizeStoredSong(draft, sourceFilename);
}

// ── JSON normalizeLyrics helper ───────────────────────────────────────────────

function normalizeLyrics(raw: any[]): LyricSection[] {
  return raw.map((sec, si) => ({
    section: sec.section || `Section ${si + 1}`,
    lines: (sec.lines || []).map((line: any, li: number) =>
      typeof line === "string"
        ? { id: `u${si}-${li}`, text: line }
        : { id: line.id || `u${si}-${li}`, text: line.text || "", barId: line.barId }
    ),
  }));
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function parseAnalysisFile(file: File): Promise<ParseResult> {
  const nameLower = file.name.toLowerCase();
  const fileExtension = nameLower.match(/\.[^.]+$/)?.[0] ?? "";
  const filenameBase = file.name.replace(/\.[^.]+$/, "");

  // ── JSON file upload ────────────────────────────────────────────────────
  if (nameLower.endsWith(".json")) {
    let raw: any;
    try { raw = JSON.parse(await file.text()); } catch {
      throw new Error("The JSON file could not be parsed.");
    }
    const completeness = validatePayloadCompleteness(raw);
    const result = buildFromStructured(raw, file.name, filenameBase, JSON.stringify(raw, null, 2), []);
    // Inject completeness data
    result.structuredPayloadFound = true;
    result.structuredPayloadComplete = completeness.isComplete;
    result.structuredPayloadMissingFields = completeness.missingFields;
    result.schemaVersion = raw.schema_version ?? null;
    result.fileExtension = fileExtension;
    return result;
  }

  // ── Markdown / text / ssol ───────────────────────────────────────────────
  const supported = [".md", ".txt", ".docx", ".pdf", ".ssol"];
  if (!supported.some((ext) => nameLower.endsWith(ext))) {
    throw new Error("Unsupported file type. Upload JSON, Markdown (.md), TXT, or a Song Soliloquy package (.ssol).");
  }

  let rawMarkdown = "";
  if (nameLower.endsWith(".md") || nameLower.endsWith(".txt") || nameLower.endsWith(".ssol")) {
    try {
      rawMarkdown = await file.text();
      // Normalise Windows line endings and smart quotes early
      rawMarkdown = rawMarkdown
        .replace(/\r\n/g, "\n").replace(/\r/g, "\n")
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"');
    } catch { rawMarkdown = ""; }
  }

  // Priority 1/2: structured JSON block inside file (works for both .md and .txt)
  const structuredResult = extractStructuredPayload(rawMarkdown);
  if (structuredResult) {
    const extraWarnings = structuredResult.warning ? [structuredResult.warning] : [];

    // If the structured payload is incomplete, still try Markdown extraction
    // for the missing fields and merge.
    if (!structuredResult.completeness.isComplete) {
      extraWarnings.push(
        `Structured payload found but incomplete (missing: ${structuredResult.completeness.missingFields.join(", ")}). ` +
        `Falling back to Markdown heading extraction for missing fields.`
      );
    }

    const result = buildFromStructured(structuredResult.payload, file.name, filenameBase, rawMarkdown, extraWarnings);
    result.fileExtension = fileExtension;
    result.structuredPayloadFound = true;
    result.structuredPayloadComplete = structuredResult.completeness.isComplete;
    result.structuredPayloadMissingFields = structuredResult.completeness.missingFields;
    result.schemaVersion = structuredResult.schemaVersion;

    // ── JSON-first: Markdown cross-check (disagreement detection only) ───────
    // When the JSON payload is complete, it is the single source of truth.
    // We extract Markdown counts ONLY for cross-checking — never merge sources.
    if (structuredResult.completeness.isComplete && rawMarkdown && fileExtension === ".md") {
      const mdSections = extractAllSections(rawMarkdown);
      const jsonLyrics = (structuredResult.payload.lyrics?.length ?? 0);
      const mdLyrics   = mdSections.lyrics.length;
      const jsonBars   = (structuredResult.payload.bar_analysis?.length ?? 0);
      const mdBars     = mdSections.bars.length;
      const disagree: string[] = [];
      if (mdLyrics > 0 && Math.abs(jsonLyrics - mdLyrics) > 2)
        disagree.push(`lyrics sections: JSON=${jsonLyrics}, Markdown=${mdLyrics}`);
      if (mdBars > 0 && Math.abs(jsonBars - mdBars) > 2)
        disagree.push(`bar cards: JSON=${jsonBars}, Markdown=${mdBars}`);
      if (disagree.length > 0) {
        result.song.parserWarnings = [
          ...(result.song.parserWarnings ?? []),
          `Markdown/JSON disagreement — ${disagree.join("; ")}. JSON is the authoritative source.`,
        ];
      }
    }

    return result;
  }

  // Priority 3: Markdown heading extraction
  const meta = rawMarkdown ? extractSongMetadata(rawMarkdown) : {};
  const sections = extractAllSections(rawMarkdown);

  if (!rawMarkdown) {
    sections.warnings.push("File content could not be read as text.");
  }
  if (!sections.lyrics.length && !sections.bars.length) {
    const note = nameLower.endsWith(".txt")
      ? "TXT files are supported but work best with a song-soliloquy-json block. " +
        "See docs/export-format.md for the recommended export format."
      : "No structured song-soliloquy-json payload found. " +
        "Include a structured payload for reliable full-content import.";
    sections.warnings.push(note);
  }

  const song = buildRecord({
    artist: meta.artist || "",
    title: meta.title || "",
    suggestedSlug: meta.suggestedSlug || undefined,
    filenameBase, sourceFilename: file.name, rawMarkdown,
    metadataRaw: meta as Record<string, string>,
    ...sections,
  });

  const result = toParseResult(song, "markdown", sections);
  result.fileExtension = fileExtension;
  result.structuredPayloadFound = false;
  result.structuredPayloadComplete = false;
  result.structuredPayloadMissingFields = [];
  result.schemaVersion = null;
  return result;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function buildFromStructured(
  payload: Record<string, any>,
  sourceFilename: string,
  filenameBase: string,
  rawMarkdown: string,
  extraWarnings: string[]
): ParseResult {
  const md = payload.metadata ?? {};
  const artist = md.artist || md.artist_name || "";
  const title  = md.song   || md.title       || md.song_title || "";

  const lyrics  = Array.isArray(payload.lyrics) && payload.lyrics.length
    ? normalizeLyrics(payload.lyrics) : [];
  const bars    = Array.isArray(payload.bar_analysis) && payload.bar_analysis.length
    ? payload.bar_analysis : [];
  const keyBars = Array.isArray(payload.key_bars) && payload.key_bars.length
    ? payload.key_bars : [];
  const hottestBar = (payload.hottest_bar?.bar || payload.hottest_bar?.bar_quote)
    ? { ...emptyHottestBar(), ...payload.hottest_bar }
    : null;

  // Assign ids to bars/key bars if missing
  bars.forEach((b: any, i: number) => {
    if (!b.id) b.id = `b${i + 1}`;
    b.tags = b.tags ?? [];
    b.themes = b.themes ?? [];
    b.references = b.references ?? [];
    b.bar_type = b.bar_type ?? [];
  });
  keyBars.forEach((k: any, i: number) => {
    if (!k.id) k.id = `kb${i + 1}`;
    k.classification = k.classification ?? [];
  });

  // Map notebooklm: try all known key names
  const nbRaw = payload.notebooklm_source_pack
    ?? payload.notebooklm_pack
    ?? payload.notebook_pack
    ?? null;
  const notebookPack = nbRaw
    ? { ...emptyNotebookPack(), ...nbRaw }
    : emptyNotebookPack();

  // NotebookLM questions may also be top-level
  if (!notebookPack.questions?.length && Array.isArray(payload.notebooklm_questions)) {
    notebookPack.questions = payload.notebooklm_questions;
  }

  // Map youtube: try all known key names
  const ytRaw = payload.youtube_ready_angle
    ?? payload.youtube_angle
    ?? null;
  const youtubeAngle = (ytRaw?.best_youtube_title || ytRaw?.best_title)
    ? { ...emptyYoutubeAngle(), ...ytRaw }
    : null;

  // Map raw_notes
  const rawNotes = payload.raw_notes
    ? { ...emptyRawNotes(), ...payload.raw_notes }
    : emptyRawNotes();

  const suggestedSlug = md.suggested_url_slug
    ?? md.canonical_slug
    ?? md.slug
    ?? payload.canonical_slug
    ?? undefined;

  const song = buildRecord({
    artist, title,
    suggestedSlug,
    filenameBase, sourceFilename, rawMarkdown,
    metadataRaw: md,
    lyrics, bars, keyBars, hottestBar,
    rawNotes, notebookPack, youtubeAngle,
    warnings: extraWarnings,
  });

  return toParseResult(song, "structured-json", undefined);
}

function toParseResult(
  song: StoredSong,
  parseSource: ParseResult["parseSource"],
  sections?: AllSections
): ParseResult {
  const lyricsLines = (song.lyrics ?? []).flatMap((s) => s.lines).length;
  const bars  = (song.bar_analysis ?? []).length;
  const keys  = (song.key_bars ?? []).length;
  const hasHottest = !!(song.hottest_bar?.bar);
  const nbSections = [
    song.notebook_pack?.character_narrator_profile,
    song.notebook_pack?.questions?.length,
    song.notebook_pack?.cultural_references?.length,
  ].filter(Boolean).length;
  const hasYT = !!(song.youtube_angle?.best_youtube_title);

  const lr = sections?.lyricsResult;
  const br = sections?.barResult;

  return {
    song, parseSource,
    lyricsLinesDetected:        lyricsLines,
    barAnalysisCardsDetected:   bars,
    keyBarsDetected:            keys,
    hottestBarDetected:         hasHottest,
    notebookLMSectionsDetected: nbSections,
    youtubeAngleDetected:       hasYT,
    // Complete only when ALL four core fields are present (spec requirement).
    hasCompleteContent: lyricsLines > 0 && bars > 0 && keys > 0 && hasHottest,
    // File + payload meta (filled in by callers)
    fileExtension: "",
    structuredPayloadFound: false,
    structuredPayloadComplete: false,
    structuredPayloadMissingFields: [],
    schemaVersion: null,
    // Diagnostics
    detectedLyricsHeading:       lr?.detectedHeading ?? null,
    lyricsSectionStartLine:      lr?.sectionStartLine ?? -1,
    lyricsSectionEndLine:        lr?.sectionEndLine   ?? -1,
    rejectedLyricCandidates:     lr?.rejectedCandidates ?? [],
    rejectedLyricsWithReasons:   lr?.rejectedWithReasons ?? [],
    acceptedLyricLines:          lr?.acceptedLyricLines ?? 0,
    firstFiveAcceptedLines:      lr?.firstFiveAcceptedLines ?? [],
    detectedBarAnalysisHeading: br?.detectedHeading ?? null,
    barAnalysisSectionStartLine:br?.sectionStartLine ?? -1,
    barAnalysisSectionEndLine:  br?.sectionEndLine   ?? -1,
    barLabelsFoundCount:        br?.barLabelsFound    ?? 0,
    breakdownLabelsFoundCount:  br?.breakdownLabelsFound ?? 0,
    firstThreeDetectedBars:     br?.firstThreeBars   ?? [],
    barExtractionMode:          br?.barExtractionMode ?? "none",
    barHeadingsFound:           br?.barHeadingsFound  ?? 0,
  };
}

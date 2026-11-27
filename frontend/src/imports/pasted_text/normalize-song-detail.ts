UPDATE THE SONG DETAIL READ MODEL IN normalizeSongDetail.ts.

Do not change song-soliloquy/v1.1.
Do not change Supabase.
Do not regenerate analysis.
These are read-model/UI compatibility changes only.


==================================================
1. FIX similar_songs LEGACY COERCION
==================================================

Canonical similar_songs must be read first:

source.similar_songs

Only use a legacy fallback if the legacy value ALREADY matches the canonical
similar_songs object shape.

Canonical item shape:

{
  artist: string,
  song: string,
  why_it_compares: string
}

Add a type guard:

type SimilarSong = {
  artist: string;
  song: string;
  why_it_compares: string;
};

function isCanonicalSimilarSong(value: unknown): value is SimilarSong {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.artist === "string" &&
    typeof item.song === "string" &&
    typeof item.why_it_compares === "string"
  );
}

function normalizeSimilarSongs(source: any): SimilarSong[] {
  // Canonical first.
  if (Array.isArray(source?.similar_songs)) {
    return source.similar_songs.filter(isCanonicalSimilarSong);
  }

  // Legacy fallback ONLY when the legacy entries already match
  // canonical SimilarSong shape.
  const legacy =
    source?.notebook_pack?.similar_songs_or_comparison_points;

  if (
    Array.isArray(legacy) &&
    legacy.length > 0 &&
    legacy.every(isCanonicalSimilarSong)
  ) {
    return legacy;
  }

  return [];
}

Use:

similar_songs: normalizeSimilarSongs(source)

DO NOT convert strings such as:

[
  "Song A explores similar themes",
  "Artist B has a comparable narrative"
]

into canonical similar_songs objects.

Those are NotebookLM comparison notes, not canonical similar_songs.


OPTIONAL LEGACY READ-MODEL FIELD

If legacy comparison notes need to remain visible in old songs, keep them in
an explicitly UI-only read-model property:

legacyComparisonPoints: string[]

Example:

function getLegacyComparisonPoints(source: any): string[] {
  const legacy =
    source?.notebook_pack?.similar_songs_or_comparison_points;

  if (!Array.isArray(legacy)) return [];

  return legacy.filter(
    (item): item is string => typeof item === "string"
  );
}

This field is UI-only.

Never write legacyComparisonPoints into exported Song Soliloquy JSON.

Never count it toward export_status completeness.


==================================================
2. TIGHTEN WORDPLAY PRESENCE SEMANTICS
==================================================

Wordplay is NOT a canonical top-level array.

It is derived from song.bar_analysis entries tagged as wordplay.

Create a helper:

function getWordplayBars(barAnalysis: any[]): any[] {
  if (!Array.isArray(barAnalysis)) return [];

  return barAnalysis.filter((entry) => {
    const values = [
      ...(Array.isArray(entry?.tags) ? entry.tags : []),
      ...(Array.isArray(entry?.bar_type) ? entry.bar_type : []),
    ];

    return values.some(
      (value) =>
        typeof value === "string" &&
        value.toLowerCase() === "wordplay"
    );
  });
}

Then introduce a UI-only wordplay status:

type WordplayAuditStatus =
  | "unknown"
  | "detected"
  | "audited_none";

Do NOT add this to song-soliloquy/v1.1.

It belongs only to the normalized/read-model object.


==================================================
3. DETERMINE WHETHER WORDPLAY WAS ACTUALLY AUDITED
==================================================

A bar_analysis array existing does NOT prove that the dedicated wordplay audit
was run.

Create:

function hasExplicitLanguageAuditEvidence(source: any): boolean {
  return (
    source?.language_audit === true ||
    source?.analysis_metadata?.language_audit === true ||
    source?.engine_metadata?.language_audit === true
  );
}

IMPORTANT:

Only keep checks for provenance fields that ACTUALLY EXIST in this project's
stored data.

Do not invent or persist analysis_metadata or engine_metadata merely to satisfy
this helper.

If the current stored records do not persist any explicit language-audit
provenance, then this helper should simply return false until provenance is
intentionally added later.

Example safest current implementation:

function hasExplicitLanguageAuditEvidence(source: any): boolean {
  return source?.language_audit === true;
}

If language_audit is not currently persisted in StoredSong, then use:

function hasExplicitLanguageAuditEvidence(_source: any): boolean {
  return false;
}

That is preferable to falsely claiming that an older song was audited.


==================================================
4. COMPUTE THE THREE-STATE WORDPLAY STATUS
==================================================

const normalizedBarAnalysis = Array.isArray(source?.bar_analysis)
  ? source.bar_analysis
  : [];

const wordplayBars = getWordplayBars(normalizedBarAnalysis);

const wordplayAuditEvidence =
  hasExplicitLanguageAuditEvidence(source);

let wordplayStatus: WordplayAuditStatus;

if (wordplayBars.length > 0) {
  wordplayStatus = "detected";
} else if (wordplayAuditEvidence) {
  wordplayStatus = "audited_none";
} else {
  wordplayStatus = "unknown";
}

Expose these ONLY on the read model:

wordplayBars
wordplayStatus

Do not write either as new canonical JSON fields.


==================================================
5. UPDATE analysisPresence
==================================================

Do not model wordplay as a simple boolean presence flag.

Keep canonical presence flags for actual canonical fields:

analysisPresence: {
  figurative_language: Object.prototype.hasOwnProperty.call(
    source,
    "figurative_language"
  ),

  entendres: Object.prototype.hasOwnProperty.call(
    source,
    "entendres"
  ),

  bar_analysis: Object.prototype.hasOwnProperty.call(
    source,
    "bar_analysis"
  ),

  notebooklm_source_pack:
    Object.prototype.hasOwnProperty.call(
      source,
      "notebooklm_source_pack"
    ) ||
    Object.prototype.hasOwnProperty.call(
      source,
      "notebook_pack"
    ),

  similar_songs: Object.prototype.hasOwnProperty.call(
    source,
    "similar_songs"
  ),
}

Wordplay state comes separately from:

wordplayStatus


==================================================
6. UPDATE LanguageAnalysisSection
==================================================

Use wordplayStatus:

IF wordplayStatus === "detected"

Render the wordplay cards from wordplayBars.


IF wordplayStatus === "audited_none"

Public:

"No notable wordplay detected."

Admin/editor:

Status chip:
"Analyzed — none detected"


IF wordplayStatus === "unknown"

Public:

"No wordplay detections stored."

Admin/editor:

Status chip:
"Analysis status unknown"

Supporting text:

"This record does not contain evidence that the dedicated wordplay audit was
completed."


Do NOT say:

"No notable wordplay detected."

for an older record merely because wordplayBars.length === 0.


==================================================
7. similar_songs DISPLAY
==================================================

If normalized similar_songs.length > 0:

Render canonical similar-song cards.


If similar_songs is empty but legacyComparisonPoints has entries:

Render them only in a clearly legacy NotebookLM/comparison area.

Example heading:

"Legacy Comparison Notes"

Do NOT label those notes:

"Similar Songs"

unless they actually satisfy the canonical SimilarSong shape.


==================================================
8. EXPORT / SAVE SAFETY
==================================================

Before saving or exporting canonical Song Soliloquy JSON:

Do not persist:

wordplayBars
wordplayStatus
analysisPresence
legacyComparisonPoints

These are read-model/UI properties only.

The canonical source fields remain:

bar_analysis
figurative_language
entendres
similar_songs
notebooklm_source_pack
etc.


==================================================
9. VERIFY THESE FOUR CASES
==================================================

CASE A — Legacy loose comparison notes

Input:

notebook_pack.similar_songs_or_comparison_points = [
  "Song A covers similar subject matter"
]

Expected:

similar_songs = []
legacyComparisonPoints = [
  "Song A covers similar subject matter"
]


CASE B — Legacy comparison objects already canonical-shaped

Input:

notebook_pack.similar_songs_or_comparison_points = [
  {
    artist: "Artist",
    song: "Song",
    why_it_compares: "Comparable theme"
  }
]

Expected:

similar_songs contains the object.


CASE C — Old bar_analysis, zero wordplay tags, no audit evidence

Expected:

wordplayStatus = "unknown"

UI:

"No wordplay detections stored."


CASE D — Explicit language audit evidence, zero wordplay tags

Expected:

wordplayStatus = "audited_none"

UI:

"No notable wordplay detected."


CASE E — One or more tagged wordplay bars

Expected:

wordplayStatus = "detected"

Render the detected wordplay bars.


Do not change the canonical schema.
Do not change export_status logic.
Do not make UI defaults count as populated analysis.
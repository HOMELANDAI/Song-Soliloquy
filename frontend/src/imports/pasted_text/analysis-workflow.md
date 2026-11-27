==================================================
11. IMPORT A BREAKDOWN INTEGRATION
==================================================

Patch the existing:

IMPORT A BREAKDOWN

workflow.

After the user loads JSON:

inspect:

lyrics
export_status
missing_required_fields
bar_analysis
figurative_language
entendres
key_bars
hottest_bar

Show a breakdown-state summary.

Example:

BREAKDOWN DETECTED

Metadata                ✓
Lyrics                  ✓
Bar Analysis             ✓
Metaphors                ✓
Wordplay Analysis        ✓
Entendres                ✓
Key Bars                 ✓
Hottest Bar              ✓

Status: Complete

[ VALIDATE BREAKDOWN ]

----------------------------------------

If lyrics are missing:

BREAKDOWN DETECTED

Metadata                ✓
Existing Analysis        ✓
Lyrics                   MISSING

Complete Breakdown

Paste the full lyrics to restore the canonical source
and complete the analysis.

[ lyrics textarea ]

[ ADD LYRICS & COMPLETE ]

After lyrics are supplied:

call:

completeBreakdown()

Do not merely insert lyrics into JSON without running validation.

==================================================
12. ANALYZE NEW SONG WORKFLOW
==================================================

Add analysis functionality to the existing editor/import environment.

Do NOT put an expensive public Analyze button on normal reader-facing song pages.

Within the private/editor/import workflow provide:

ANALYZE NEW SONG

Required input:

Artist
Song
Lyrics

Optional metadata:

Featured artists
Producer
Project / Album
Release date
BPM

Primary CTA:

ANALYZE SONG

When selected:

call:

analyzeSong()

==================================================
13. LANGUAGE ANALYSIS CAPABILITY DISPLAY
==================================================

If health reports:

language_audit === true

display that the current analysis engine supports:

Metaphor & Figurative Language
Wordplay
Double / Triple Entendres

Do not calculate these detections in Figma.

The backend performs them.

The current backend performs a second dedicated language-device audit after the general song analysis.

Figma should simply display the resulting:

figurative_language

entendres

and wordplay-tagged:

bar_analysis

==================================================
14. WORDPLAY DETECTION
==================================================

Wordplay currently lives inside:

bar_analysis

Do NOT create a new canonical top-level:

wordplay

field.

A wordplay bar is identified by:

bar_analysis[].tags

and/or:

bar_analysis[].bar_type

containing:

"wordplay"

The bridge/UI may derive:

const wordplayBars =
  song.bar_analysis.filter(...)

for display.

Do not modify the canonical schema.

Possible UI summary:

Wordplay: 12 bars detected

Use the backend's:

validation.counts.wordplay_bars

when available.

==================================================
15. METAPHOR / FIGURATIVE LANGUAGE DISPLAY
==================================================

Use:

song.figurative_language

Each item already contains:

type
phrase
line
section
meaning
why_it_works

Do not paraphrase:

phrase

or:

line

when rendering highlights.

The exact string is required for lyric highlighting.

==================================================
16. ENTENDRE DISPLAY
==================================================

Use:

song.entendres

Each item includes:

type
phrase
line
section
confidence
meanings

Render confidence clearly:

HIGH
MEDIUM
LOW

Render each meaning layer separately.

Do not merge the layers into one paragraph if the existing design supports separate rows/cards.

==================================================
17. ANALYSIS PROGRESS UI
==================================================

When an AI mode is running, show an analysis state.

Use the existing Song Soliloquy visual system.

Suggested logical stages:

SONG SOLILOQUY ANALYSIS

Parsing lyrics
Analyzing bars
Detecting metaphors
Detecting wordplay
Detecting entendres
Selecting key bars
Selecting hottest bar
Building NotebookLM material
Building YouTube angle
Validating JSON

Do not fake exact real-time completion percentages unless the backend actually reports progress.

If the backend currently returns only final results, use an indeterminate progress/loading presentation.

Do not falsely show individual stages as completed before the response returns.

==================================================
18. RESULT SUMMARY
==================================================

After a successful full or complete analysis, show:

ANALYSIS COMPLETE

Bar Analysis:
{validation.counts.bar_analysis}

Wordplay Bars:
{validation.counts.wordplay_bars}

Figurative Language:
{validation.counts.figurative_language}

Entendres:
{validation.counts.entendres}

Key Bars:
{validation.counts.key_bars}

Hottest Bar:
{song.hottest_bar.bar}

Heat Score:
{song.hottest_bar.score}

Engine:
{engine_version}

Status:
{song.export_status}

If:

language_audit

is present in the response, also show:

Language Audit

Metaphors / Figurative:
{language_audit.figurative_language_detected}

Wordplay Bars:
{language_audit.wordplay_bars_detected}

Entendres:
{language_audit.entendres_detected}

==================================================
19. VALIDATION WARNINGS
==================================================

Use:

response.validation.errors
response.validation.warnings

Display structured issues.

Examples:

BAR_NOT_ANCHORED
KEY_BAR_NOT_ANCHORED
HOTTEST_BAR_NOT_ANCHORED
FIGURATIVE_PHRASE_NOT_ANCHORED
FIGURATIVE_LINE_NOT_ANCHORED
FIGURATIVE_BREAKDOWN_MISSING
ENTENDRE_PHRASE_NOT_ANCHORED
ENTENDRE_LINE_NOT_ANCHORED
ENTENDRE_LAYER_COUNT
ENTENDRE_LAYER_EVIDENCE_MISSING
WORDPLAY_BREAKDOWN_MISSING
WORDPLAY_TECHNICAL_NOTES_MISSING

Do not delete affected analysis automatically.

Show:

Review Required

and the message supplied by the backend.

==================================================
20. CANONICAL RESULT HANDLING
==================================================

The backend returns:

response.song

Treat that object as the canonical Song Soliloquy analysis.

Do not rebuild it from UI fields.

Do not independently regenerate sections.

Do not merge demo/default analysis over it.

Store:

response.song

as the analysis source of truth.

==================================================
21. PRESERVE APPLICATION STORAGE FIELDS
==================================================

The existing Figma backend may require application-specific fields such as:

id
publication_status
uploaded_at

These are application/storage concerns, not canonical Song Soliloquy v1.1 analysis fields.

When replacing an existing analysis with the backend result:

preserve required application-level identifiers.

Example conceptually:

const appRecord = {
  ...response.song,
  id: existingRecord.id,
  publication_status:
    existingRecord.publication_status ?? "draft",
  uploaded_at:
    existingRecord.uploaded_at ?? new Date().toISOString()
};

Do not allow those runtime fields to alter the actual analysis.

If the application has a download/export function for canonical Song Soliloquy JSON, export the canonical schema fields rather than unrelated application-state fields.

==================================================
22. SAVE AFTER ANALYSIS
==================================================

Do not automatically publish a newly generated breakdown.

After analysis:

store result in local/editor state.

Show:

[ REVIEW BREAKDOWN ]

[ SAVE DRAFT ]

Use the application's existing song-save mechanism for persistence.

Do not create a second competing persistence system.

==================================================
23. FAILURE HANDLING
==================================================

If analysis fails:

DO NOT erase:
- lyrics
- metadata
- imported JSON
- existing analysis

Keep the user's state intact.

Show a useful error.

Examples:

Analysis engine unavailable.

AI analysis is not currently configured.

Song analysis could not be completed.

Validation failed. Review the highlighted fields.

Provide:

[ RETRY ]

when appropriate.

Do not silently fall back to fake/demo analysis.

==================================================
24. CAPABILITY-AWARE UI
==================================================

The UI should derive capabilities from:

getEngineCapabilities()

For example:

const canAnalyze =
  capabilities?.modes?.includes("full");

const canComplete =
  capabilities?.modes?.includes("complete");

const canValidate =
  capabilities?.modes?.includes("validate");

const supportsLanguageAudit =
  capabilities?.language_audit === true;

Do not expose controls for unsupported modes.

==================================================
25. ENGINE VERSION
==================================================

Display engine/version information only in the editor/admin/import environment.

Example:

Song Soliloquy Engine
v1.1.0

Schema
song-soliloquy/v1.1

Language Audit
Enabled

Do not clutter normal reader-facing song pages with engine diagnostics.

==================================================
26. FUTURE-PROOFING
==================================================

Do not assume the current engine version forever.

Do not write UI logic such as:

if engine_version === "1.1.0"

unless a specific compatibility issue requires it.

Use capabilities instead:

modes
language_audit
enforced_detection
schema_version

This allows Supabase to gain future capabilities without requiring Figma to be rewritten for every backend upgrade.

==================================================
27. OPTIONAL RE-ANALYSIS ACTION
==================================================

For older imported Song Soliloquy records, allow an editor action:

COMPLETE WITH CURRENT ENGINE

This must call:

mode: "complete"

not:

mode: "full"

Purpose:

Use the current engine to detect missing:
- metaphors
- figurative language
- wordplay
- entendres

while preserving existing:
- bar analysis
- key bars
- hottest bar
- notes
- NotebookLM
- YouTube
- SEO
- comparisons

==================================================
28. DO NOT DUPLICATE MASTER SPEC IN FIGMA
==================================================

CRITICAL:

Do not place the full Song Soliloquy Master Spec prompt inside Figma code.

Do not ask Figma's own AI model to analyze lyrics.

Do not create client-side prompts for:
- metaphors
- wordplay
- entendres
- key bars
- hottest bars

Those responsibilities belong to:

song-soliloquy-analyze

This prevents frontend/backend version drift.

==================================================
29. SECURITY BOUNDARY
==================================================

Never expose:

OPENAI_API_KEY
SUPABASE_SERVICE_ROLE_KEY
Supabase secret keys

in frontend code.

Use only the existing public Supabase client connection.

Analysis controls should live in the existing editor/import/admin workflow rather than normal public reader views.

Do not add a new unauthenticated public-facing analysis page as part of this patch.

==================================================
30. EXISTING CRUD BACKEND
==================================================

Do not remove or replace:

make-server-0aa31684

It currently handles existing song storage behavior.

The new architecture is:

CRUD/storage:
make-server-0aa31684

Analysis:
song-soliloquy-analyze

These are separate responsibilities.

==================================================
31. BRIDGE API
==================================================

Expose a clean interface to the rest of Figma:

songSoliloquyEngine.getCapabilities()

songSoliloquyEngine.analyze({
  metadata,
  lyrics
})

songSoliloquyEngine.complete({
  existingAnalysis,
  lyrics
})

songSoliloquyEngine.validate({
  existingAnalysis,
  lyrics
})

No component outside the bridge should need to know the Edge Function implementation details.

==================================================
32. ACCEPTANCE TEST — CONNECTION
==================================================

Open Import / Analysis workflow.

Expected:

Figma calls:

song-soliloquy-analyze

with:

{
  "mode": "health"
}

Expected UI:

Engine Connected

and capabilities are loaded.

==================================================
33. ACCEPTANCE TEST — NEW SONG
==================================================

Given:

metadata
+
lyrics
+
no analysis

When:

ANALYZE SONG

Then:

mode = full

Expected result contains:

metadata
lyrics
song_context
figurative_language
entendres
bar_analysis
key_bars
hottest_bar
raw_notes
notebooklm_source_pack
notebooklm_questions
youtube_ready_angle
seo
similar_songs

==================================================
34. ACCEPTANCE TEST — PARTIAL BREAKDOWN
==================================================

Given:

existing bar_analysis
existing key_bars
existing hottest_bar
lyrics

but missing:

figurative_language
entendres

When:

COMPLETE BREAKDOWN

Then:

mode = complete

Expected:

existing bar analysis preserved
existing key bars preserved
existing hottest bar preserved

missing figurative language generated
missing entendres generated
wordplay language audit performed
anchors validated

==================================================
35. ACCEPTANCE TEST — MISSING LYRICS
==================================================

Given:

existing analysis
+
lyrics missing

Show:

ADD LYRICS

After lyrics are supplied:

mode = complete

Expected:

lyrics inserted
existing analysis preserved
metaphors validated/completed
wordplay validated/completed
entendres validated/completed
export_status recalculated

==================================================
36. ACCEPTANCE TEST — COMPLETE FILE
==================================================

Given:

export_status = complete
lyrics populated

When:

VALIDATE

Then:

mode = validate

Expected:

no unnecessary AI analysis
no rewriting
validation results returned

==================================================
37. ACCEPTANCE TEST — LANGUAGE AUDIT
==================================================

For a completed full analysis:

Expected backend response may contain:

language_audit: {
  figurative_language_detected: number,
  wordplay_bars_detected: number,
  entendres_detected: number
}

Expected UI:

display counts.

Verify that wordplay lines appear inside:

bar_analysis

tagged:

wordplay

Verify metaphors appear inside:

figurative_language

Verify double/triple meanings appear inside:

entendres

==================================================
38. ACCEPTANCE TEST — FAILURE
==================================================

Disconnect or force an analysis error.

Expected:

existing JSON remains intact
lyrics remain intact
metadata remains intact
no demo content appears
user can retry

==================================================
39. FINAL APPLICATION RULE
==================================================

FIGMA IS NOT THE SONG SOLILOQUY ANALYST.

SUPABASE IS THE SONG SOLILOQUY ANALYSIS ENGINE.

FIGMA MUST:
- collect input
- determine the appropriate operation
- call the engine
- display progress
- render returned analysis
- display validation issues
- save reviewed results

SUPABASE MUST:
- perform full analysis
- complete partial analysis
- detect metaphors
- detect wordplay
- detect entendres
- select key bars
- select hottest bar
- build supplemental content
- validate the canonical result

==================================================
40. DEFINITION OF DONE
==================================================

This Figma patch is complete only when:

1. The existing Supabase connection is reused.
2. Figma successfully queries the song-soliloquy-analyze health mode.
3. Engine capabilities are stored in application state.
4. New songs can call full mode.
5. Partial breakdowns can call complete mode.
6. Complete breakdowns can call validate mode.
7. Missing-lyrics imports route to complete mode after lyrics are supplied.
8. Metaphor results are rendered from figurative_language.
9. Wordplay bars are derived from bar_analysis tags/bar_type.
10. Entendres are rendered from entendres.
11. Validation issues are visible.
12. Existing analysis is never unnecessarily regenerated.
13. Existing CRUD/storage behavior remains functional.
14. No OpenAI or Supabase backend secret is exposed.
15. No demo/default analysis is introduced.
16. Figma does not duplicate the Song Soliloquy Master Spec.
17. Future backend capabilities can be discovered through health/capability responses.
18. The canonical Song Soliloquy JSON remains the source of truth.

IMPLEMENT THIS AS A PATCH TO THE EXISTING SONG SOLILOQUY FIGMA MAKE APPLICATION.
DO NOT REDESIGN OR REBUILD UNRELATED PARTS OF THE APP.
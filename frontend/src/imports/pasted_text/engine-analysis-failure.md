THE FIRST REAL ANALYZE SONG TEST FAILED UPSTREAM.

DO NOT CHANGE THE NORMALIZER OR LANGUAGE ANALYSIS EMPTY STATES.
THEY ARE WORKING CORRECTLY.

Live Supabase logs confirm that the Drake full-analysis request reached:

song-soliloquy-analyze

but returned:

HTTP 502

The UI then incorrectly continued into Song Detail with an empty/partial record,
which produced 0 bars, 0 key bars, NOT ANALYZED language sections, etc.

FIX THE ENGINE ANALYSIS FAILURE FLOW BEFORE ANOTHER TEST.


==================================================
1. DISTINGUISH THREE RESULT STATES
==================================================

For analyze(), complete(), and validate(), distinguish:

A. TRANSPORT / BACKEND FAILURE

Examples:
- supabase.functions.invoke throws
- FunctionsHttpError
- HTTP 4xx / 5xx
- response body contains no song

Behavior:

- DO NOT call saveEngineDraft()
- DO NOT call addAnalysis()
- DO NOT navigate to Song Detail
- DO NOT replace the current imported/new-song record
- DO NOT manufacture an empty canonical result
- preserve artist/song metadata
- preserve lyrics
- preserve imported JSON if present
- remain on the Upload/EngineAnalysisPanel screen
- show the real backend error


B. ANALYSIS RETURNED A SONG BUT VALIDATION IS INCOMPLETE

Example:

response.song exists
response.ok === false
validation.errors.length > 0

This is NOT the same as a transport failure.

Behavior:

- keep response.song as the returned canonical draft
- label it INCOMPLETE
- show validation errors/warnings
- allow REVIEW BREAKDOWN
- allow SAVE DRAFT
- do not publish automatically


C. SUCCESSFUL VALID ANALYSIS

response.song exists
response.ok === true

Behavior:

- use response.song as canonical result
- show analysis counts
- allow Review Breakdown
- allow Save Draft
- never auto-publish


==================================================
2. SURFACE THE REAL FUNCTIONS HTTP ERROR
==================================================

The parser-test diagnostic already knows how to inspect
FunctionsHttpError.error.context and read the raw Supabase Edge Function
Response.

Reuse the same error-reading logic for EngineAnalysisPanel.

When song-soliloquy-analyze returns HTTP 502, display:

ANALYSIS FAILED

HTTP STATUS:
502

MODE:
full

ENGINE:
song-soliloquy-engine/1.1.0

MODEL:
<value returned by backend if present>

BACKEND ERROR:
<the exact error string returned by the Edge Function>

If the body is JSON, parse and show:

error
mode
engine_version
model

Also include a collapsible:

TECHNICAL DETAILS

containing the sanitized response body.

Never display:
- OPENAI_API_KEY
- Supabase secret keys
- Authorization headers


==================================================
3. DO NOT CREATE AN EMPTY SONG AFTER FAILURE
==================================================

Audit Upload.tsx and EngineAnalysisPanel.tsx.

There must be no flow resembling:

try analyze
catch error
create/save StoredSong anyway
navigate to song page

or:

analysisResult ?? emptySong

for a failed Analyze operation.

The Song Detail normalizer is a READ SAFETY LAYER.

It must NOT be used to manufacture a fake successful analysis after the backend
failed.


==================================================
4. SAVE DRAFT GUARD
==================================================

saveEngineDraft() must only receive an engine-produced analysis object when:

response.song exists.

Add a hard guard:

if (!response?.song) {
  throw new Error(
    "Cannot save engine analysis draft because the analysis response contains no song."
  );
}

Do not save a normalized display object as the canonical engine result.


==================================================
5. KEEP USER INPUT AFTER FAILURE
==================================================

If Analyze Song fails:

Artist stays populated.
Song title stays populated.
Lyrics stay populated.
Metadata stays populated.

The user should be able to click RETRY without pasting lyrics again.


==================================================
6. ADD FAILURE PANEL
==================================================

In EngineAnalysisPanel show:

ANALYSIS FAILED

The analysis service returned an error. Your lyrics and metadata have been
preserved.

[backend error]

RETRY ANALYSIS

Do not redirect away from this panel.


==================================================
7. DO NOT RETRY AUTOMATICALLY
==================================================

Do not automatically resend failed OpenAI analysis requests.

Analysis calls may incur API usage.

Only retry when the user explicitly clicks RETRY ANALYSIS.


==================================================
8. VERIFY WITHOUT CHANGING THE ANALYSIS ENGINE
==================================================

Do not change:
- song-soliloquy-analyze
- OPENAI_API_KEY
- Supabase publishable key
- Song Soliloquy schema
- normalizeSongDetail
- analysis prompts

First fix error visibility.

Then rerun the SAME short Drake test once.

I need the exact backend error returned by the HTTP 502 response.

Report the complete sanitized error panel after that retry.
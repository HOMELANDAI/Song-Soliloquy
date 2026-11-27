
==================================================
3. CREATE A SINGLE ANALYSIS BRIDGE
==================================================

Create a reusable application service/module.

Use a location consistent with the existing codebase, for example:

/lib/songSoliloquyEngine.ts

or:

/services/songSoliloquyEngine.ts

Reuse the existing configured Supabase client.

Do not hard-code:
- Supabase URL
- service role key
- OpenAI key
- secret keys

The browser must never know OPENAI_API_KEY.

The existing Supabase connection handles transport/authentication.

==================================================
4. TYPES
==================================================

Create types equivalent to:

type AnalysisMode =
  | "health"
  | "full"
  | "complete"
  | "validate";

type EngineCapabilities = {
  ok: boolean;
  engine_version: string;
  schema_version: string;
  model: string | null;
  openai_configured: boolean;
  language_audit: boolean;
  enforced_detection: string[];
  modes: string[];
};

type ValidationIssue = {
  code: string;
  path: string;
  message: string;
};

type ValidationResult = {
  valid: boolean;

  errors: ValidationIssue[];

  warnings: ValidationIssue[];

  counts: {
    lyric_sections: number;
    lyric_lines: number;
    bar_analysis: number;
    wordplay_bars: number;
    key_bars: number;
    figurative_language: number;
    entendres: number;
  };
};

type AnalysisResponse = {
  ok: boolean;

  mode: "full" | "complete" | "validate";

  engine_version: string;

  model: string | null;

  song: any;

  validation: ValidationResult;

  language_audit?: {
    figurative_language_detected: number;
    wordplay_bars_detected: number;
    entendres_detected: number;
  };

  error?: string;
};

==================================================
5. ENGINE INVOCATION
==================================================

Create one low-level invocation helper.

Conceptually:

async function invokeSongSoliloquyEngine(body: any) {
  const { data, error } = await supabase.functions.invoke(
    "song-soliloquy-analyze",
    {
      body
    }
  );

  if (error) {
    throw error;
  }

  if (!data) {
    throw new Error("Song Soliloquy engine returned no data.");
  }

  if (data.ok === false && data.error) {
    throw new Error(data.error);
  }

  return data;
}

Use the EXISTING Supabase client already connected to this application.

Do not manually construct a URL such as:

/functions/v1/server/...

Do not append:

/make-server-0aa31684

to the analysis call.

Use the Supabase functions invocation mechanism directly.

==================================================
6. CAPABILITY DISCOVERY
==================================================

Create:

async function getEngineCapabilities()

Call:

{
  mode: "health"
}

Expected response includes:

{
  ok: true,
  engine_version: "...",
  schema_version: "song-soliloquy/v1.1",
  model: "...",
  openai_configured: true/false,
  language_audit: true,
  enforced_detection: [
    "figurative_language",
    "wordplay",
    "entendres"
  ],
  modes: [
    "full",
    "complete",
    "validate"
  ]
}

Do not hard-code backend capabilities if the health endpoint supplies them.

Use the health response as the source of truth.

Cache the successful capability response in application state for the current session.

Do not make a new health request every time a component re-renders.

==================================================
7. CAPABILITY STATE
==================================================

Create application state such as:

type EngineState = {
  status:
    | "idle"
    | "checking"
    | "ready"
    | "unavailable"
    | "misconfigured";

  capabilities: EngineCapabilities | null;

  error: string | null;
};

On opening the analysis/import/editor workflow:

status = "checking"

Call getEngineCapabilities().

If:

ok === true
AND openai_configured === true

set:

status = "ready"

If:

ok === true
AND openai_configured === false

set:

status = "misconfigured"

Show:

"Song Soliloquy analysis engine is connected, but AI analysis is not configured."

Do not expose technical secrets.

If the health request fails:

status = "unavailable"

Show:

"Song Soliloquy analysis engine is currently unavailable."

Do not destroy the imported JSON.

Do not lose the user's pasted lyrics.

==================================================
8. ANALYSIS ACTIONS
==================================================

Create these bridge methods:

analyzeSong()
completeBreakdown()
validateBreakdown()

----------------------------------------
ANALYZE NEW SONG
----------------------------------------

async function analyzeSong({
  metadata,
  lyrics
})

Call:

{
  mode: "full",
  metadata,
  lyrics
}

Use when:

- lyrics exist
- little or no existing analysis exists

The returned:

data.song

becomes the canonical analysis result.

----------------------------------------
COMPLETE BREAKDOWN
----------------------------------------

async function completeBreakdown({
  existingAnalysis,
  lyrics
})

Call:

{
  mode: "complete",
  existing_analysis: existingAnalysis,
  lyrics
}

Use when:

- an imported JSON contains existing analysis
- some required data is missing
- newly pasted lyrics need to complete an older file
- metaphor detection is incomplete
- wordplay analysis is incomplete
- entendre detection is incomplete
- another required Song Soliloquy component is incomplete

IMPORTANT:

The backend owns preserve-first behavior.

Figma must not reconstruct or regenerate existing analysis itself.

----------------------------------------
VALIDATE BREAKDOWN
----------------------------------------

async function validateBreakdown({
  existingAnalysis,
  lyrics
})

Call:

{
  mode: "validate",
  existing_analysis: existingAnalysis,
  lyrics
}

This mode must not request new creative analysis.

Use it for:

- complete imported JSON
- pre-publication checks
- post-edit checks
- checking exact lyric anchors
- checking key bars
- checking hottest bar
- checking metaphors
- checking entendres
- checking required fields

==================================================
9. AUTOMATIC MODE SELECTION
==================================================

Create a helper:

determineAnalysisMode(record)

The user should not normally need to understand backend modes.

Decision logic:

IF no meaningful existing analysis exists
AND lyrics exist:

return "full"

IF meaningful existing analysis exists
AND any required analysis field is missing/incomplete:

return "complete"

IF existing analysis exists
AND lyrics were just added to an older partial breakdown:

return "complete"

IF export_status === "complete"
AND lyrics exist:

return "validate"

Do not call full analysis on an existing completed breakdown.

Do not call full analysis simply because lyrics were newly supplied.

==================================================
10. WHAT COUNTS AS EXISTING ANALYSIS
==================================================

Treat a record as having meaningful existing analysis if one or more of these are populated:

song_context
bar_analysis
key_bars
hottest_bar
raw_notes
figurative_language
entendres
notebooklm_source_pack
notebooklm_questions
youtube_ready_angle
seo
similar_songs

Do not overwrite these locally before sending complete mode.

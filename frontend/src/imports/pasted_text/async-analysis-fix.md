CORRECTION: DO NOT IMPLEMENT A JSON PARSE-REPAIR RETRY.

The latest failure is NOT an unparseable-output failure.

Live Supabase logs confirm:

POST /song-soliloquy-analyze
HTTP 504
execution_time_ms = 150122

The request hit Supabase's 150-second request idle timeout.

The currently deployed song-soliloquy-analyze function ALREADY uses
OpenAI Responses API Structured Outputs:

text.format = {
  type: "json_schema",
  strict: true,
  schema
}

Do not replace that with response_format.
Do not add a model retry for this error.
Do not retry the Drake analysis again until this architecture is fixed,
because repeating the same synchronous request can consume API credits
and hit the same timeout.


==================================================
FIX: CONVERT FULL/COMPLETE ANALYSIS TO ASYNC BACKGROUND JOBS
==================================================

Preserve:
- song-soliloquy/v1.1
- all current Song Soliloquy prompts
- exact-anchor validation
- preserve-first complete behavior
- language audit
- current OPENAI_API_KEY
- current model for this patch
- current frontend failure guards
- current canonical JSON output

Do NOT change the model as part of this timeout fix.


==================================================
1. OPENAI REQUESTS: USE BACKGROUND MODE
==================================================

Refactor the existing OpenAI call so FULL and COMPLETE analysis do not wait
synchronously for the model response.

When starting a model generation call use the existing Responses API body,
including the existing text.format json_schema, but add:

background: true

Keep:

store: false
reasoning: { effort: "high" }
text.format.type = "json_schema"
text.format.strict = true

Do NOT poll OpenAI in a while-loop inside the same Supabase request.


==================================================
2. START BOTH EXISTING ANALYSIS PASSES IN PARALLEL
==================================================

The current engine performs two model calls:

A. General/full Song Soliloquy analysis
B. Dedicated figurative-language / wordplay / entendre audit

Start BOTH as OpenAI background responses during the initial request.

This is important:

Do not wait for A to finish before starting B.

They both have the supplied lyrics already and can execute independently.

Return their OpenAI response IDs immediately.

Example canonical pending response:

HTTP 202

{
  "ok": true,
  "pending": true,
  "mode": "full",
  "engine_version": "song-soliloquy-engine/1.1.0",
  "model": "<current model>",
  "job": {
    "general_response_id": "resp_...",
    "language_audit_response_id": "resp_..."
  }
}

This initial Edge Function request should finish quickly.


==================================================
3. ADD A POLL/STATUS ACTION
==================================================

Add an internal analysis action for polling.

Prefer:

mode: "status"

Request body:

{
  "mode": "status",
  "analysis_mode": "full" | "complete",
  "general_response_id": "...",
  "language_audit_response_id": "...",
  "metadata": {...},
  "lyrics": ...,
  "existing_analysis": {... only when needed ...}
}

The frontend already retains lyrics/metadata during analysis, so it may send
the original source data with the poll request.

No API keys or secrets are sent by the frontend.


==================================================
4. EACH STATUS REQUEST MUST BE SHORT
==================================================

For each response ID call:

GET https://api.openai.com/v1/responses/{response_id}

using OPENAI_API_KEY server-side.

Perform ONE status check per ID per Edge Function invocation.

Do NOT sit inside the Edge Function waiting for completion.


==================================================
5. PENDING RESPONSE
==================================================

If either OpenAI response has status:

queued
or
in_progress

return quickly:

HTTP 202

{
  "ok": true,
  "pending": true,
  "mode": "<original mode>",
  "engine_version": "...",
  "model": "...",
  "job": {
    "general_response_id": "...",
    "language_audit_response_id": "..."
  },
  "stages": {
    "general_analysis": "<status>",
    "language_audit": "<status>"
  }
}


==================================================
6. FINALIZE ONLY AFTER BOTH COMPLETE
==================================================

When BOTH background responses report completed:

- extract structured general-analysis output
- extract structured language-audit output
- JSON parse each output
- for COMPLETE mode apply protectedMerge()
- mergeLanguageAudit()
- run validateSong()
- run finalizeStatus()
- run final validateSong()

Then return the same final canonical response shape the frontend already expects:

HTTP 200

{
  "ok": validation.valid,
  "pending": false,
  "mode": "...",
  "engine_version": "...",
  "model": "...",
  "song": canonicalSong,
  "validation": {...},
  "language_audit": {...}
}

Do not save the song inside this function.
Existing frontend Save Draft behavior remains authoritative.


==================================================
7. HANDLE TERMINAL OPENAI STATES EXPLICITLY
==================================================

Do not collapse every non-completed OpenAI response into
"unparseable output."

Handle:

failed
cancelled
incomplete

explicitly.

Return the sanitized OpenAI error/status details.

Only classify an actual parse failure as unparseable when the engine reaches:

"OpenAI returned output that could not be parsed as JSON."

A 504 / idle timeout must NEVER be labeled an unparseable-output error.


==================================================
8. FRONTEND POLLING
==================================================

Update songSoliloquyEngine.analyze() so HTTP 202 + pending:true is not treated
as failure.

Flow:

analyze()
→ receives job IDs
→ poll status endpoint approximately every 2 seconds
→ continue while pending:true
→ resolve only when final response.song exists
→ throw EngineInvocationError only for genuine terminal failure

Polling is status retrieval, NOT automatic regeneration/retry.

Do not issue another POST that starts new model generations while polling.


==================================================
9. FRONTEND UI DURING ASYNC ANALYSIS
==================================================

While pending:

Keep:
- Artist
- Song
- Lyrics
- metadata

Show:

ANALYSIS IN PROGRESS

General analysis: queued / in progress / complete
Language audit: queued / in progress / complete
Elapsed time: <time>

Do not enable Save Draft or Review until response.song exists.

Allow Cancel UI polling if desired, but do not discard the user's inputs.


==================================================
10. POLLING EXPIRATION
==================================================

Because the request uses OpenAI background mode with store:false,
do not poll indefinitely.

Use a reasonable client polling window below the temporary-response lifetime,
for example 8-9 minutes.

If it expires:

- stop polling
- preserve all inputs
- show a timeout message
- allow the user to explicitly Retry analysis

Retry analysis starts a NEW background job only when the user clicks it.


==================================================
11. KEEP STRUCTURED OUTPUTS EXACTLY AS CURRENTLY IMPLEMENTED
==================================================

Do not remove or weaken:

text: {
  format: {
    type: "json_schema",
    name: schemaName,
    strict: true,
    schema
  }
}

No json_object fallback.

No freeform response.

No parse-repair model call unless we later prove an actual structured-output
parse defect exists after the async architecture is functioning.


==================================================
12. FIX THE CURRENT FRONTEND ERROR CLASSIFICATION
==================================================

The frontend currently described this 504 as:

"model returned unparseable output"

That is incorrect.

Recognize:

HTTP 504
or
"Request idle timeout limit (150s) reached"

as:

ANALYSIS REQUEST TIMED OUT

not:

UNPARSEABLE MODEL OUTPUT

Keep the sanitized technical error available.


==================================================
13. VERIFY WITHOUT RUNNING THE DRAKE ANALYSIS YET
==================================================

After implementation report:

- initial full-analysis request returns 202 rather than waiting for completion
- both OpenAI calls use background:true
- both response IDs are returned
- polling performs only GET status/retrieve requests
- no polling request waits for the model
- both outputs are merged only after both are completed
- existing exact-anchor and validation pipeline remains intact
- frontend does not save/navigate before final song exists
- 504 is no longer classified as unparseable output
- no model or schema change was made

Do not automatically rerun the Drake lyrics.
Wait for explicit test approval.
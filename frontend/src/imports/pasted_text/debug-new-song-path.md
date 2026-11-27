THE FAILURE HANDLING IS IMPLEMENTED, BUT THE ACTUAL NEW-SONG SUBMIT PATH IS
STILL NOT REACHING songSoliloquyEngine.analyze().

I checked live Supabase logs after the latest Drake submission.

Observed:
- song-soliloquy-analyze POST 200 in ~213ms
- this appears to be the health/capability request
- NO new full-analysis request
- NO new 502
- therefore the submit path stops BEFORE the actual analyze() invocation

DO NOT rewrite EngineInvocationError.
DO NOT change Supabase.
DO NOT change the Edge Function.
DO NOT change the normalizer.

DEBUG AND FIX THE NEW SONG FORM CLICK PATH ITSELF.


==================================================
1. TRACE EVERY STEP BEFORE analyze()
==================================================

In the actual Analyze New Song form/button handler, add a visible submit trace.

UI-only debug state:

submitTrace: string[]

When Analyze Song is clicked, append these stages IN ORDER:

1. "button-click"
2. "form-valid"
3. "capabilities-ready"
4. "mode-full"
5. "invoke-start"
6. "invoke-returned"

If any stage is not reached, show exactly where execution stopped.


==================================================
2. ELIMINATE FORM RELOAD / SILENT SUBMIT
==================================================

Inspect the actual form containing Artist / Song / Lyrics.

If using <form onSubmit={...}>:

the handler MUST begin with:

event.preventDefault();

and the Analyze button should be:

type="submit"

Do not also attach a competing click handler that resets state or changes phase.

OR:

use:

type="button"

and call the analyze handler directly.

Use ONE submission mechanism only.

The browser must not reload, navigate, reset component state, or submit the form
natively.


==================================================
3. DO NOT USE determineMode() TO BLOCK A NEW SONG
==================================================

For the explicit "Analyze New Song" form:

record === null
+
artist exists
+
song/title exists
+
lyrics are non-empty

means the intended operation is definitively:

mode = "full"

Do not allow determineMode(), record presence, export_status, or legacy analysis
presence to prevent this explicit action.

determineMode() can remain useful for imported/existing records.

For this New Song button, call the existing analyze bridge directly.


==================================================
4. SHOW LOCAL VALIDATION FAILURES
==================================================

Do not silently return.

If artist is missing, display:
"Artist is required."

If song/title is missing:
"Song title is required."

If lyrics are missing:
"Lyrics are required."

Also show the trace stage where validation stopped.

Confirm the form fields map to the metadata names the bridge expects.

Pay particular attention to a possible mismatch such as:

form state:
songTitle

but validation/payload:
metadata.song

or:

form state:
title

but handler expects:
song

Normalize those values BEFORE the call.

The payload metadata should contain the canonical artist/song/title values
required by the existing bridge.


==================================================
5. CHECK THE ENGINE CAPABILITY GATE
==================================================

The New Song action must not silently stop because:

canAnalyze === false
engine status === idle
capabilities have not finished loading

If capabilities are not loaded:

await ensureCapabilities()

Then:

if engine is ready, proceed immediately to invoke-start.

If engine is not ready, show a visible error explaining why.

Never just return.


==================================================
6. CALL THE BRIDGE FROM THE SAME HANDLER
==================================================

Immediately after the trace reaches "invoke-start", execute the EXISTING
songSoliloquyEngine.analyze() call.

Do not:
- save draft first
- change Upload phase first
- navigate first
- call CRUD first
- create StoredSong first

The sequence must be:

CLICK
→ preventDefault
→ local validation
→ ensure capabilities
→ mode full
→ invoke-start
→ songSoliloquyEngine.analyze(...)
→ invoke-returned
→ inspect response
→ only then save/review/navigate


==================================================
7. MAKE THE TRACE VISIBLE IN PREVIEW
==================================================

Temporarily render under the Analyze Song button:

SUBMIT TRACE

button-click
form-valid
capabilities-ready
mode-full
invoke-start
invoke-returned

Also display:

artist present: yes/no
song present: yes/no
lyrics chars: <number>
engine status: <status>
canAnalyze: true/false

Do not display the lyrics themselves.
Do not display keys.


==================================================
8. VERIFY THE ACTUAL HANDLER
==================================================

After fixing it, report:

- component containing the Artist/Song/Lyrics form
- handler function name
- whether it uses onSubmit or onClick
- whether preventDefault() is used
- exact stage ordering
- exact existing bridge method called
- whether any early-return conditions remain before invoke-start

Do NOT ask me to retry lyrics yet.

First confirm that the button path can reach "invoke-start".
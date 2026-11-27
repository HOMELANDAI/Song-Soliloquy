WE FOUND THE EXACT FRONTEND BUG.

The latest submit trace stopped at:

button-click ← stopped here

Diagnostics:

artist present: no
song present: no
lyrics chars: 4725
engine status: ready

Therefore:

- lyrics state is wired correctly
- Artist input is NOT feeding the value run() validates
- Song input is NOT feeding the value run() validates
- song-soliloquy-analyze was never invoked
- this is NOT an engine/backend error

FIX THE INPUT STATE BINDINGS AND LOCAL-VALIDATION PRESENTATION ONLY.

Do not change Supabase.
Do not change song-soliloquy-analyze.
Do not change the analysis bridge.
Do not change the schema.
Do not change normalizeSongDetail.


==================================================
1. TRACE THE ACTUAL ARTIST AND SONG INPUT STATE
==================================================

Open EngineAnalysisPanel.tsx and identify the exact React state/value used by:

Artist input

and

Song Title input.

For each input inspect:

value={...}
onChange={...}

Then inspect run().

The values validated inside run() MUST come from those exact same state variables.

Do not create a second metadata object that is never synchronized with the input fields.


==================================================
2. USE ONE SOURCE OF TRUTH FOR NEW-SONG INPUT
==================================================

For record === null, use explicit new-song form state.

Example:

const [artistInput, setArtistInput] = useState("");
const [songInput, setSongInput] = useState("");
const [lyricsInput, setLyricsInput] = useState("");

Bind:

<input
  value={artistInput}
  onChange={(e) => setArtistInput(e.target.value)}
/>

<input
  value={songInput}
  onChange={(e) => setSongInput(e.target.value)}
/>

<textarea
  value={lyricsInput}
  onChange={(e) => setLyricsInput(e.target.value)}
/>

Use the ACTUAL existing input components/styles; do not redesign the UI.

If the component already has equivalent variables, reuse them rather than introducing duplicates.


==================================================
3. BUILD CANONICAL METADATA INSIDE run()
==================================================

Immediately when run() starts:

const artist = artistInput.trim();
const song = songInput.trim();
const lyrics = lyricsInput;

Then validate THOSE variables:

if (!artist) {
  setLocalValidationError("Artist is required.");
  return;
}

if (!song) {
  setLocalValidationError("Song title is required.");
  return;
}

if (!lyrics.trim()) {
  setLocalValidationError("Lyrics are required.");
  return;
}

Only after validation build:

const metadata = {
  artist,
  song,
  title: song
};

If there are other metadata fields already collected, preserve them:

const metadata = {
  ...existingMetadata,
  artist,
  song,
  title: song
};

The canonical analysis call must receive:

songSoliloquyEngine.analyze({
  metadata,
  lyrics
});


==================================================
4. DO NOT VALIDATE AGAINST STALE metadata STATE
==================================================

Remove patterns such as:

if (!metadata.artist) ...
if (!metadata.song) ...

when metadata is a stale object that is not directly bound to the visible inputs.

Also inspect for mismatches such as:

artistName
vs
artist

songTitle
vs
song

title
vs
song

newSong.artist
vs
metadata.artist

The visible form values must be normalized once inside run() before validation.


==================================================
5. FIX THE DEBUG PRESENCE PANEL
==================================================

The debug panel must use the same source variables as run():

artist present: Boolean(artistInput.trim())
song present: Boolean(songInput.trim())
lyrics chars: lyricsInput.length

Do not calculate these from a different metadata object.

That way the panel itself verifies the wiring.


==================================================
6. LOCAL VALIDATION IS NOT ENGINE FAILURE
==================================================

Currently:

Artist is required.

is being rendered under:

ANALYSIS FAILED
ENGINE ERROR
BACKEND ERROR

That is incorrect.

Separate:

localValidationError

from:

engineErrorDetail

For local form validation, render a small inline message near the form:

"Artist is required."
"Song title is required."
"Lyrics are required."

Do NOT:

- set engine status to ENGINE ERROR
- populate Backend error
- populate HTTP status
- show Engine version/model placeholders
- show the red backend failure panel

The engine remains:

ready

because no request was attempted.


==================================================
7. ONLY ENGINE INVOCATION ERRORS USE FAILURE PANEL
==================================================

FailurePanel should appear ONLY when:

songSoliloquyEngine.analyze(...)

was actually called and threw EngineInvocationError or another invocation error.

Therefore:

LOCAL VALIDATION FAILURE
→ inline validation message
→ trace stops before form-valid
→ engine status remains ready

ENGINE FAILURE
→ invoke-start was reached
→ show ANALYSIS FAILED panel
→ show HTTP / engine / model / backend error


==================================================
8. CORRECT TRACE SEMANTICS
==================================================

Current trace showed:

button-click ← stopped here

That is correct because validation failed.

After Artist + Song are correctly wired, a valid submission should show:

■ button-click
■ form-valid
■ capabilities-ready
■ mode-full
■ invoke-start

and then either:

■ invoke-returned

or an engine failure after invoke-start.


==================================================
9. PRESERVE INPUTS DURING CAPABILITY CHECKS
==================================================

Check whether ensureCapabilities() or an engine-state update causes
EngineAnalysisPanel to rerender/reset Artist and Song.

Input state must NOT be initialized from props on every render.

Bad:

const artist = record?.metadata?.artist ?? "";

Good:

const [artistInput, setArtistInput] = useState(
  () => record?.metadata?.artist ?? ""
);

Do not reset artistInput/songInput when engine.status changes.

Only reset them when the user explicitly starts a new blank record or a genuinely different record is loaded.


==================================================
10. REPORT EXACTLY WHAT WAS WRONG
==================================================

After fixing it, report:

1. the Artist input's value state variable
2. the Artist input's onChange setter
3. the Song input's value state variable
4. the Song input's onChange setter
5. the variables run() now validates
6. the metadata object passed to analyze()
7. whether any engine/capability rerender was resetting those fields
8. confirmation that local validation no longer sets ENGINE ERROR

Do not retry the Drake lyrics automatically.

Once the debug panel shows:

artist present: yes
song present: yes
lyrics chars: > 0

the form wiring is fixed.
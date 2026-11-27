# Fix new-song Artist/Song input wiring + separate local validation from engine failure

## Context

The "Analyze New Song" form in `EngineAnalysisPanel.tsx` never reaches
`songSoliloquyEngine.analyze()`. The live submit trace stops at
`button-click ← stopped here` with `artist present: no`, `song present: no`,
`lyrics chars: 4725`, `engine status: ready`. So:

- The `lyrics` state (a direct inline `useState<string>` — `value={lyrics}`,
  `onChange={(e) => setLyrics(e.target.value)}`) works.
- The Artist/Song values that `run()` validates (`meta.artist` / `meta.song`,
  an object `useState` updated through the `Field` wrapper via
  `setMeta({ ...meta, artist: v })`) read empty at submit time, so the
  `isNewSong` validation fails before `form-valid` and no request is sent.
- This is a pure frontend wiring/validation-presentation bug. The Supabase
  Edge Function, the analysis bridge, the schema, and `normalizeSongDetail`
  are all correct and must not change.

Additionally, local validation currently calls `setError(...)` and
`setEngineStatus("error")`. Because `error` drives the red `FailurePanel`
(`EngineAnalysisPanel.tsx:341-343`), "Artist is required." is wrongly shown
under **ANALYSIS FAILED / ENGINE ERROR / BACKEND ERROR** even though no request
was attempted. Local validation must be a small inline message and must NOT
touch engine status or the failure panel.

Intended outcome: with Artist + Song + Lyrics filled, the trace advances
`button-click → form-valid → capabilities-ready → mode-full → invoke-start →
invoke-returned`, a real `song-soliloquy-analyze` full request is sent, and the
debug panel reads `artist present: yes`, `song present: yes`, `lyrics chars: >0`.

## Scope

Single file: `src/app/components/upload/EngineAnalysisPanel.tsx`.
Do NOT change: Supabase, `song-soliloquy-analyze`, the bridge
(`songSoliloquyEngine.ts`), the schema, `normalizeSongDetail.ts`, or the two
render sites in `Upload.tsx` (they are correct: `record={null}` idle-phase panel
is the only one that renders the Artist/Song form; `record={result}` preview
panel intentionally has no new-song inputs).

## Changes (all in `EngineAnalysisPanel.tsx`)

### 1. Dedicated new-song input state (mirror the working `lyrics` pattern)
Replace the Artist/Song reliance on the `meta` object with two dedicated
lazily-initialized string states (spec §2, §9 — lazy init so an engine/status
re-render never re-seeds them from props):

```ts
const [artistInput, setArtistInput] = useState(() => record?.metadata?.artist ?? "");
const [songInput,  setSongInput]  = useState(() => record?.metadata?.song ?? "");
```

Keep the remaining optional fields (`featured_artists`, `producer`, `project`,
`release_date`, `bpm`) in `meta`, but switch their `onChange` to the functional
updater form `setMeta((prev) => ({ ...prev, X: v }))` to remove any stale-closure
risk.

Bind the Artist/Song `Field`s directly to the new setters (Field already passes
the string value):
```tsx
<Field label="Artist *" value={artistInput} onChange={setArtistInput} />
<Field label="Song *"   value={songInput}   onChange={setSongInput} />
```
Reuse the existing `Field` component and styles — no UI redesign.

### 2. Validate the same variables inside `run()` and build metadata from them
At the top of `run()` (spec §3, §4):
```ts
const artist = artistInput.trim();
const song   = songInput.trim();
```
Validate `artist`, `song`, and `lyrics` (these exact variables). Then build:
```ts
const metadata = isNewSong
  ? { ...optionalMetaFields, artist, song, title: song }
  : (record!.metadata ?? {});
```
`title: song` is included for canonical safety. `optionalMetaFields` = the
trimmed `meta` extras. Call `songSoliloquyEngine.analyze({ metadata, lyrics })`
unchanged.

### 3. Separate local validation from engine failure (spec §6, §7)
Add `const [localError, setLocalError] = useState<string | null>(null)`.
- Validation failures call `setLocalError("Artist is required." | "Song title is
  required." | "Lyrics are required.")` and `return` — they must NOT set
  `error`, `errorDetail`, or `engineStatus` (engine stays `idle`/`ready`), and
  the trace stops before `form-valid` (correct).
- Clear `localError` at the start of every `run()` and when the invocation is
  actually attempted.
- Render `localError` as a small inline message directly under the form / near
  the Analyze button (reuse the existing `Banner tone="warn"` or a simple inline
  `<p>` in the panel's palette) — never the red `FailurePanel`.
- `FailurePanel` (lines 341-343) stays gated only on `error` (real invocation
  errors after `invoke-start`).

### 4. Debug panel reads the same source variables (spec §5)
Update the `SubmitTrace` props so presence is computed from the exact variables
`run()` uses, unconditionally:
```tsx
artistPresent={Boolean(artistInput.trim())}
songPresent={Boolean(songInput.trim())}
lyricsChars={lyrics.length}
```
(Drop the `isNewSong ? … : record?.metadata` branch so the panel truthfully
verifies the wiring.)

## Verification (end-to-end, no auto-retry of Drake)

1. Run the app / open `/upload`, click **Analyze New Song** (idle-phase panel,
   `record={null}`).
2. Type an Artist, a Song title, and paste any lyrics. Confirm the debug panel
   updates live to `artist present: yes`, `song present: yes`, `lyrics chars: >0`
   as you type — this proves the binding.
3. Clear Artist and click **Analyze Song**: confirm an inline "Artist is
   required." appears near the form, `engine status` stays `ready`/`idle`, the
   red ANALYSIS FAILED panel does NOT appear, and the trace stops before
   `form-valid`.
4. Fill all three and click **Analyze Song**: confirm the trace advances through
   `invoke-start` → `invoke-returned` (or a real engine failure after
   `invoke-start`), and that a `POST /functions/v1/song-soliloquy-analyze` full
   request appears in the Supabase logs (`console.info "[Song Soliloquy]
   analyze:start"` then `analyze:response`).

## Report to produce after implementation (spec §10)
1. Artist input value var: `artistInput`
2. Artist onChange setter: `setArtistInput`
3. Song input value var: `songInput`
4. Song onChange setter: `setSongInput`
5. Variables `run()` validates: `artistInput.trim()`, `songInput.trim()`,
   `lyrics.trim()`
6. metadata passed to `analyze()`: `{ ...optional meta, artist, song, title: song }`
7. Engine/capability re-render resetting fields: no remount occurs (Field is
   module-scope; EngineStore transitions re-render, not remount); lazy `useState`
   initializers further ensure props never re-seed the inputs.
8. Confirmation: local validation sets only `localError` (inline) and no longer
   sets ENGINE ERROR / `error` / `errorDetail` / engine status.

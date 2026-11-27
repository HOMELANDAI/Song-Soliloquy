# SONG SOLILOQUY — FIGMA ENGINE PATCH

## PATCH NAME

**Lyrics Rehydration + Partial Breakdown Completion**

## PATCH TYPE

Import workflow enhancement / JSON completion / lyric-source restoration / analysis preservation.

## PRIMARY TARGET

Patch the existing **Import a Breakdown** workflow in the current Song Soliloquy Figma application.

Do **not** redesign the approved interface.

Do **not** create a separate application.

Do **not** replace the existing Song Detail architecture.

Do **not** regenerate completed analysis unnecessarily.

---

# 1. PURPOSE

Song Soliloquy breakdown JSON files may sometimes contain:

* metadata
* song context
* bar analysis
* key bars
* hottest bar
* raw notes
* NotebookLM material
* YouTube material
* SEO
* similar songs
* figurative-language analysis
* entendre analysis

while the actual `lyrics` field is missing or empty.

The application must allow the user to supply those missing lyrics **inside the existing Import a Breakdown workflow**.

Once supplied, the site must merge those lyrics into the existing Song Soliloquy JSON and complete only the parts of the breakdown that actually depend on having exact lyric text.

---

# 2. PRIMARY RULE

## EXISTING ANALYSIS IS AUTHORITATIVE

If analysis already exists in the JSON:

**PRESERVE IT.**

Do not regenerate it merely because the original JSON did not contain the lyrics.

The site is performing:

**rehydration + validation + targeted completion**

not:

**full analysis regeneration**

Primary architecture:

**Existing Analysis + User-Supplied Lyrics → Completed Song Soliloquy JSON**

---

# 3. DO NOT OVERWRITE THESE FIELDS

When lyrics are added, preserve populated existing values for:

* `metadata`
* `song_context`
* `bar_analysis`
* `key_bars`
* `hottest_bar`
* `raw_notes`
* `notebooklm_source_pack`
* `notebooklm_questions`
* `youtube_ready_angle`
* `seo`
* `similar_songs`

Also preserve populated:

* `figurative_language`
* `entendres`

unless an exact lyric anchor needs correction.

Never erase existing explanatory analysis because the lyric array was absent.

---

# 4. MODIFY THE EXISTING "IMPORT A BREAKDOWN" DIALOG

When the user imports a Song Soliloquy JSON:

### STEP 1 — Parse the JSON

Read the imported JSON normally.

### STEP 2 — Inspect the lyrics field

Determine whether:

`lyrics`

is:

* present and populated
* missing
* empty
* malformed
* or listed inside `missing_required_fields`

### STEP 3 — Branch the import workflow

If usable lyrics already exist:

**DO NOT ASK FOR LYRICS.**

Continue the normal import workflow.

If lyrics are missing:

expand the existing modal with:

## COMPLETE BREAKDOWN — ADD LYRICS

Display:

**Lyrics are missing from this breakdown.**

**The existing Song Soliloquy analysis has been detected and will be preserved. Add the song lyrics to complete and validate the breakdown.**

Provide:

### Paste Lyrics

Large multiline textarea.

Placeholder:

`Paste the complete song lyrics here...`

### Upload Lyrics

Allow:

* `.txt`
* `.md`

If practical, also accept plain-text compatible lyric files already supported by the application.

Primary CTA:

**ADD LYRICS & COMPLETE BREAKDOWN**

Secondary action:

**IMPORT AS INCOMPLETE**

---

# 5. SHOW IMPORT STATUS

After JSON parsing, show a simple status summary.

Example:

## Breakdown Detected

**Song:** Ransom — Sinatra's Demons

**Metadata:** Found
**Bar Analysis:** Found
**Key Bars:** Found
**Hottest Bar:** Found
**NotebookLM:** Found
**YouTube Angle:** Found
**Lyrics:** Missing

Then show:

**This breakdown can be completed by adding the lyrics. Existing analysis will not be replaced.**

---

# 6. LYRICS PARSER

Create a lyric parser that converts pasted/uploaded lyric text into the canonical Song Soliloquy format:

```ts
type LyricSection = {
  section: string;
  lines: string[];
};
```

Recognize section headers including:

* `[Intro]`
* `[Verse]`
* `[Verse 1]`
* `[Verse 2]`
* `[Verse 3]`
* `[Chorus]`
* `[Hook]`
* `[Bridge]`
* `[Outro]`
* `[Pre-Chorus]`
* `[Refrain]`
* `[Interlude]`

Also support artist-specific section names such as:

`[Verse 1: Ransom]`

`[Chorus: Artist Name]`

Preserve the section name.

Example:

```json
{
  "section": "Verse 1: Ransom",
  "lines": [
    "First lyric line",
    "Second lyric line"
  ]
}
```

---

# 7. PRESERVE EXACT USER-SUPPLIED LYRIC TEXT

Do not rewrite lyric lines.

Do not normalize:

* punctuation
* apostrophes
* capitalization
* spelling
* slang
* contractions
* parenthetical ad-libs
* censored spellings

Trim only meaningless blank lines around sections.

The exact lyric text becomes the canonical lyric evidence for the record.

---

# 8. NO SECTION HEADERS

If the user pastes lyrics without section labels, store them as:

```json
[
  {
    "section": "Lyrics",
    "lines": [
      "line one",
      "line two",
      "line three"
    ]
  }
]
```

Do not refuse the import simply because section labels are absent.

---

# 9. MERGE LYRICS INTO THE EXISTING JSON

Do not create a second analysis object.

Do not create a separate lyrics-only record.

Merge the lyrics directly into the imported JSON.

Required behavior:

```ts
const next = structuredClone(existingSong);

next.lyrics = parsedLyrics;
```

Then remove `"lyrics"` from:

```ts
missing_required_fields
```

if lyric parsing succeeded.

---

# 10. PRESERVE-FIRST MERGE RULE

Correct:

```ts
return {
  ...existingSong,
  lyrics: parsedLyrics
};
```

Incorrect:

```ts
return {
  ...existingSong,
  ...DEFAULT_ANALYSIS,
  lyrics: parsedLyrics
};
```

Incorrect:

```ts
return regenerateEntireSong(lyrics);
```

Never allow a template, demo object, placeholder object, or default song to overwrite real analysis.

---

# 11. RUN A LYRICS-DEPENDENT COMPLETION PASS

After lyrics are added, run:

```ts
completeBreakdownWithLyrics(existingSong, suppliedLyrics)
```

This function must perform targeted completion only.

It must NOT regenerate the entire Song Soliloquy analysis.

---

# 12. VALIDATE EXISTING BAR ANALYSIS

For every:

```ts
bar_analysis[].bar
```

check whether the quoted bar appears in the supplied lyrics.

Support:

1. exact lyric-line match
2. exact contiguous text spanning adjacent lyric lines

If the bar matches:

mark it validated.

If it does not match:

**DO NOT DELETE THE ANALYSIS.**

Preserve:

* `breakdown`
* `deeper_read`
* `technical_notes`
* `why_it_hits`
* themes
* tags
* bar type
* pop culture references
* entendre explanation

Generate a warning:

**Existing bar analysis could not be exactly anchored to the supplied lyrics. The analysis was preserved. Review the quoted bar.**

---

# 13. VALIDATE KEY BARS

Validate every:

```ts
key_bars[].bar
```

against supplied lyrics.

If an exact match exists:

mark valid.

If not:

preserve the key-bar analysis and generate:

`KEY_BAR_NOT_ANCHORED`

Do not delete it.

---

# 14. VALIDATE HOTTEST BAR

Validate:

```ts
hottest_bar.bar
```

against the supplied lyrics.

Preserve:

* why it wins
* surface meaning
* hidden meaning
* technical craft
* viewer reaction potential
* YouTube discussion value
* score

If the quotation cannot be anchored exactly, show:

`HOTTEST_BAR_NOT_ANCHORED`

Do not discard the hottest-bar analysis.

---

# 15. FIGURATIVE LANGUAGE VALIDATION

For each:

```ts
figurative_language[]
```

validate:

```text
phrase must exist character-for-character inside line
line must exist character-for-character inside lyrics
```

Required relationship:

**PHRASE ⊂ LINE ⊂ LYRICS**

If already correct:

preserve the entry.

If the explanation is valid but the stored quote is slightly different from the supplied lyric:

attempt an **anchor repair**.

---

# 16. ENTENDRE VALIDATION

For every:

```ts
entendres[]
```

validate:

```text
phrase must exist inside line
line must exist inside supplied lyrics
```

Preserve:

* type
* confidence
* meaning layers
* evidence
* interpretation

Do not regenerate the interpretation simply because the stored quote needs re-anchoring.

---

# 17. ANCHOR REPAIR

When an analysis entry clearly references a lyric line but the quotation differs slightly:

attempt to locate the exact supplied lyric.

Example:

Existing analysis contains:

`"life a business God gave it to you"`

Supplied lyric contains:

`"But life's a business, God gave it to you, he ain't gon' manage it"`

If the intended match is unambiguous:

update only the quote/anchor fields.

Preserve the explanation.

For figurative language:

update:

* `phrase`
* `line`
* `section`

For entendres:

update:

* `phrase`
* `line`
* `section`

For bar analysis:

update the quoted `bar` only when the intended lyric is unmistakable.

Log that an automatic anchor repair occurred.

---

# 18. DO NOT SILENTLY FUZZY-MATCH

Fuzzy matching may help **find a candidate**.

Fuzzy matching must not automatically certify an incorrect quotation as valid.

Only automatically repair an anchor when there is one clear match.

If multiple possible lines exist:

flag:

`AMBIGUOUS_ANCHOR_REPAIR`

and preserve the original analysis for review.

---

# 19. COMPLETE MISSING FIGURATIVE-LANGUAGE ANALYSIS

If:

```ts
figurative_language
```

is absent or empty because the original breakdown lacked lyrics:

run a **targeted figurative-language completion pass**.

Analyze the newly supplied lyrics for:

* metaphor
* simile
* symbol
* personification
* notable imagery

Create entries using the canonical Song Soliloquy format.

Each new entry must contain:

* type
* exact phrase
* exact line
* section
* meaning
* why it works

Do not rewrite any unrelated analysis field.

---

# 20. COMPLETE MISSING ENTENDRE ANALYSIS

If:

```ts
entendres
```

is absent or empty because the original breakdown lacked lyrics:

run a targeted entendre detection pass.

Detect credible:

* double entendres
* triple entendres

For each:

* exact phrase
* exact full line
* section
* confidence
* layer-by-layer meanings
* evidence

Do not force an entendre to increase count.

If none exist, an explicit empty array is valid.

---

# 21. OPTIONAL TARGETED MODEL CALL

If Song Soliloquy has access to an AI analysis endpoint, use it only for missing lyric-dependent fields.

Use a contract equivalent to:

## COMPLETION REQUEST

You are completing an existing Song Soliloquy JSON record.

The existing analysis is authoritative.

Do not rewrite populated:

* metadata
* song_context
* bar_analysis
* key_bars
* hottest_bar
* raw_notes
* notebooklm_source_pack
* notebooklm_questions
* youtube_ready_angle
* seo
* similar_songs

The user has supplied the missing lyrics.

Tasks:

1. organize the supplied lyrics into the canonical lyrics structure;
2. validate existing bar quotes against the lyrics;
3. validate key bars;
4. validate the hottest bar;
5. complete figurative_language only if missing/incomplete;
6. complete entendres only if missing/incomplete;
7. make all phrase/line anchors exact;
8. preserve all existing explanatory analysis;
9. recalculate `missing_required_fields`;
10. recalculate `export_status`;
11. return the updated JSON only.

**Do not regenerate the entire breakdown.**

---

# 22. RECALCULATE REQUIRED FIELDS

After completion, evaluate:

```ts
const requiredFields = [
  "metadata",
  "lyrics",
  "figurative_language",
  "entendres",
  "bar_analysis",
  "key_bars",
  "hottest_bar",
  "raw_notes",
  "notebooklm_source_pack",
  "notebooklm_questions",
  "youtube_ready_angle",
  "seo",
  "similar_songs"
];
```

Determine actual missing fields from the updated record.

---

# 23. EXPORT STATUS

If all required fields are populated:

```json
{
  "export_status": "complete",
  "missing_required_fields": []
}
```

If another required field remains missing:

```json
{
  "export_status": "incomplete",
  "missing_required_fields": [
    "actual_missing_field"
  ]
}
```

Adding lyrics does not automatically mean the breakdown is complete.

Completion status must reflect actual data.

---

# 24. COMPLETION WARNINGS

Create structured warnings.

Recommended:

```ts
type CompletionWarning = {
  code:
    | "BAR_NOT_ANCHORED"
    | "KEY_BAR_NOT_ANCHORED"
    | "HOTTEST_BAR_NOT_ANCHORED"
    | "FIGURATIVE_LINE_NOT_ANCHORED"
    | "FIGURATIVE_PHRASE_NOT_ANCHORED"
    | "ENTENDRE_LINE_NOT_ANCHORED"
    | "ENTENDRE_PHRASE_NOT_ANCHORED"
    | "AMBIGUOUS_ANCHOR_REPAIR"
    | "MISSING_REQUIRED_FIELD";

  message: string;
  path?: string;
};
```

Warnings must not destroy existing analysis.

---

# 25. COMPLETION RESULT

Recommended result:

```ts
type CompletionResult = {
  song: SongSoliloquy;
  warnings: CompletionWarning[];
  repairedAnchors: number;
  preservedBarAnalysisCount: number;
  completedFields: string[];
};
```

---

# 26. USER FEEDBACK AFTER COMPLETION

After processing, show a completion summary.

Example:

## Breakdown Completed

**Lyrics:** Added
**Existing Bar Analysis:** 18 preserved
**Key Bars:** 7 preserved
**Hottest Bar:** Preserved
**Figurative Language:** Validated
**Entendres:** Validated
**Anchor Repairs:** 2
**Warnings:** 0

**Status: COMPLETE**

Button:

**IMPORT BREAKDOWN**

---

# 27. WARNING STATE

If unresolved issues remain:

## Lyrics Added — Review Needed

**Lyrics:** Added successfully
**Existing Analysis:** Preserved
**Quote Anchors Requiring Review:** 3

Buttons:

**REVIEW WARNINGS**

**IMPORT AS INCOMPLETE**

Do not falsely label it complete.

---

# 28. COMPLETE JSON MUST BE SAVED

After successful completion, the application must save/download/store **one combined Song Soliloquy JSON record** containing:

* the original analysis
* the newly supplied lyrics
* repaired lyric anchors if applicable
* completed lyric-dependent fields
* updated export status

Do not maintain a separate lyric sidecar as the canonical source.

The JSON remains the source of truth.

---

# 29. DO NOT SUBSTITUTE DEMO CONTENT

Uploaded records must never receive:

* demo lyrics
* sample lyrics
* fake bars
* placeholder analysis
* demo key bars
* demo hottest bars

If content is unavailable:

leave it missing and report it.

Do not silently populate from a template.

---

# 30. CRITICAL BAR-ANALYSIS PRESERVATION TEST

Given:

```text
lyrics = missing

bar_analysis = 18 entries

key_bars = 7 entries

hottest_bar = populated

raw_notes = populated

NotebookLM = populated

YouTube = populated
```

When the user adds lyrics:

Expected:

```text
lyrics = populated

bar_analysis = SAME 18 entries

key_bars = SAME 7 entries

hottest_bar = SAME analysis

raw_notes = SAME

NotebookLM = SAME

YouTube = SAME
```

Only exact lyric quote anchors may be corrected when needed.

---

# 31. FIGURATIVE-LANGUAGE COMPLETION TEST

Given:

```text
lyrics = missing
figurative_language = []
bar_analysis = populated
```

After lyrics are supplied:

Expected:

```text
lyrics = populated

bar_analysis = untouched

figurative_language = generated from supplied lyrics

all phrase/line anchors valid
```

---

# 32. COMPLETE JSON TEST

Given an imported JSON where:

```json
{
  "export_status": "incomplete",
  "missing_required_fields": ["lyrics"]
}
```

and every other required field is valid:

after valid lyrics are supplied and anchors pass:

```json
{
  "export_status": "complete",
  "missing_required_fields": []
}
```

---

# 33. ALREADY-COMPLETE JSON TEST

If lyrics already exist:

* do not show Add Lyrics
* do not make an AI completion call
* do not regenerate analysis
* import normally

---

# 34. PARTIAL-BEYOND-LYRICS TEST

If:

```json
{
  "missing_required_fields": [
    "lyrics",
    "notebooklm_questions"
  ]
}
```

after lyrics are added:

```json
{
  "missing_required_fields": [
    "notebooklm_questions"
  ],
  "export_status": "incomplete"
}
```

Do not falsely change the file to complete.

---

# 35. UI DESIGN REQUIREMENT

Keep the existing Song Soliloquy visual language.

Do not redesign:

* modal dimensions unnecessarily
* typography hierarchy
* color system
* theme
* cards
* buttons
* navigation
* song page
* motion system

Add the new completion state as a natural extension of the existing **Import a Breakdown** dialog.

---

# 36. FINAL IMPLEMENTATION PRINCIPLE

The application must operate according to this rule:

## EXISTING ANALYSIS IS AUTHORITATIVE.

## USER-SUPPLIED LYRICS REHYDRATE THE RECORD.

## BAR ANALYSIS MUST NOT BE REGENERATED MERELY BECAUSE LYRICS WERE ABSENT.

## EXACT LYRIC ANCHORS ARE VALIDATED AFTER THE USER SUPPLIES THE LYRICS.

## ONLY MISSING LYRICS-DEPENDENT ANALYSIS SHOULD BE GENERATED.

## THE COMPLETED JSON CONTAINS BOTH THE ORIGINAL ANALYSIS AND THE SUPPLIED LYRICS.

## THE JSON REMAINS THE SOURCE OF TRUTH.

Implement this patch throughout the existing Import a Breakdown workflow without changing unrelated Song Soliloquy functionality.

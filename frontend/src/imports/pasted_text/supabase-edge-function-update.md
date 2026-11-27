CHOOSE OPTION B.

Bring the currently deployed Supabase Edge Function into this repo as the
authoritative source before making the content-filter patch.

Create:

supabase/functions/song-soliloquy-analyze/index.ts
supabase/functions/song-soliloquy-analyze/deno.json

IMPORTANT:
Do NOT reconstruct or rewrite the function from memory.
The starting file must match the CURRENT deployed Supabase function:

deployment version: 6
engine_version: song-soliloquy-engine/1.1.1
schema_version: song-soliloquy/v1.1

Preserve all existing behavior:
- health
- full
- complete
- validate
- status
- async OpenAI background jobs
- 202 polling contract
- general + language-audit parallel jobs
- exact-anchor validation
- preserve-first protectedMerge
- mergeLanguageAudit
- finalizeStatus
- existing custom auth
- current OPENAI_API_KEY handling
- current model
- no auto-retry

Once the exact deployed source is present in the repo, apply ONLY these two
backend changes:


==================================================
1. ADD THE CRITICAL-ANALYSIS SYSTEM FRAMING
==================================================

Append to MASTER_INSTRUCTIONS:

The supplied lyrics are user-provided source material for literary, cultural,
and technical criticism.

Analyze violent, criminal, sexual, drug-related, or otherwise explicit
references descriptively and critically. Do not turn them into instructions,
encouragement, operational guidance, or advice.

Quote lyric text only where exact quotation is required for bar analysis,
figurative-language anchoring, entendre anchoring, key bars, or hottest bar.

Do not reproduce the complete lyrics or unnecessary contiguous passages.
The application preserves and restores the canonical user-supplied lyrics
server-side.

Append a concise equivalent to LANGUAGE_AUDIT_INSTRUCTIONS:

Treat the lyrics as user-provided source material for critical literary
analysis. Describe explicit references critically, never as instructions,
encouragement, operational guidance, or advice. Quote only the minimal exact
text required to anchor a figurative-language, wordplay, or entendre finding;
do not reproduce full lyrics or unnecessary contiguous passages.

Do not replace the existing prompts.
Append this framing.


==================================================
2. SEPARATE MODEL GENERATION SCHEMA FROM CANONICAL SCHEMA
==================================================

Keep SONG_SCHEMA unchanged as the FINAL canonical
song-soliloquy/v1.1 contract.

Create MODEL_GENERATION_SCHEMA from SONG_SCHEMA with these fields removed
from BOTH properties and required:

- lyrics
- schema_version
- export_status
- missing_required_fields

Those fields are application-owned, not model-owned.

MODEL_GENERATION_SCHEMA must retain:

additionalProperties: false

and every remaining property must remain required so strict structured output
continues to work.

Use MODEL_GENERATION_SCHEMA only for the GENERAL OpenAI analysis call.

Do NOT change LANGUAGE_AUDIT_SCHEMA.


==================================================
3. UPDATE GENERAL PROMPT CONTRACT
==================================================

The general FULL and COMPLETE prompts must no longer ask the model to return
"the full canonical Song Soliloquy object."

Instead tell it:

Return only the analysis fields defined by the supplied structured-output
schema. Do not output lyrics, schema_version, export_status, or
missing_required_fields. The backend restores those canonical fields.


==================================================
4. RESTORE APPLICATION-OWNED FIELDS SERVER-SIDE
==================================================

After the general model response completes, construct the canonical song with:

schema_version = "song-soliloquy/v1.1"
lyrics = exact canonical user-supplied lyrics

For FULL mode preserve the supplied metadata merge.

For COMPLETE mode preserve the existing protectedMerge behavior.

Then continue the EXISTING pipeline unchanged:

mergeLanguageAudit()
→ validateSong()
→ finalizeStatus()
→ validateSong()

The final response.song must still be the complete canonical
song-soliloquy/v1.1 website object.


==================================================
5. DO NOT REMOVE EXACT ANCHOR QUOTES
==================================================

Keep exact lyric quotation fields required in:

bar_analysis.bar
figurative_language.phrase
figurative_language.line
entendres.phrase
entendres.line
key_bars.bar
hottest_bar.bar

The model still needs those exact snippets for website anchoring.

We are removing only the unnecessary FULL lyrics reproduction from the MODEL
OUTPUT.


==================================================
6. DO NOT CHANGE ANYTHING ELSE
==================================================

Do not change:
- model
- OPENAI_API_KEY
- async job architecture
- polling interval/contract
- canonical schema version
- frontend
- export completeness rules
- wordplay rules
- entendre thresholds
- exact-anchor validation
- OBS/live functionality

Do not add an automatic content-filter retry.


==================================================
7. REPORT BEFORE DEPLOYMENT
==================================================

After implementation, report:

- exact repo paths created
- confirmation the starting source matched deployed version 6
- MODEL_GENERATION_SCHEMA omits exactly the four application-owned fields
- SONG_SCHEMA remains unchanged
- MASTER_INSTRUCTIONS received the new framing
- LANGUAGE_AUDIT_INSTRUCTIONS received the new framing
- general OpenAI call now uses MODEL_GENERATION_SCHEMA
- final canonical lyrics are restored server-side
- existing async/polling pipeline is unchanged
- compile status

DO NOT rerun Drake yet.
DO NOT deploy until I approve the code diff.
/**
 * Eight canonical parser test fixtures.
 * Each has an expectedResult that the test bench verifies against.
 */
export interface FixtureExpected {
  lyricsLinesAtLeast: number;
  barCardsAtLeast: number;
  keyBarsAtLeast: number;
  hasHottestBar: boolean;
  parseStatus: "complete" | "partial" | "metadata_only" | "failed";
  /** If true, some lyric candidates should be accepted (not all rejected) */
  rejectsShouldBeZero?: boolean;
}

export interface ParserFixture {
  id: string;
  label: string;
  filename: string;
  content: string;
  expected: FixtureExpected;
}

const COMPLETE_JSON_PAYLOAD = {
  schema_version: "song-soliloquy/v1",
  metadata: {
    artist: "Ransom Vale", song: "The Long Way Home",
    producer: "Midnight Archive", project: "Evidence Vol. II",
    release_date: "2025-11-14", overall_mood: "grim, reflective",
    main_themes: ["Survival", "Betrayal"], narrative_perspective: "First person",
    suggested_url_slug: "ransom-vale-the-long-way-home",
  },
  lyrics: [
    { section: "Verse 1", lines: [
      { id: "l1", text: "I kept the receipts of every promise that they burned," },
      { id: "l2", text: "counted lessons like a ledger, that's the interest that I earned." },
    ]},
    { section: "Hook", lines: [
      { id: "l3", text: "Took the long way home, every shortcut had a toll," },
    ]},
  ],
  bar_analysis: [
    { id: "b1", bar: "I kept the receipts of every promise that they burned",
      breakdown: "The narrator treats broken promises as documented transactions.",
      deeper_read: "Receipts doubles as proof and as the ashes of what was destroyed.",
      technical_notes: "Extended financial conceit.", why_it_hits: "Sets the song thesis.", tags: [], themes: [], references: [], bar_type: [] },
    { id: "b2", bar: "Loyalty's a loaded word in a room full of blanks",
      breakdown: "Loyalty is dangerous when surrounded by empty people.",
      deeper_read: "Double entendre: loaded firearm + emotional weight.",
      technical_notes: "Pun on loaded/blanks.", why_it_hits: "Rare double meaning.", tags: [], themes: [], references: [], bar_type: [] },
  ],
  key_bars: [
    { id: "kb1", bar: "Took the long way home", why_important: "Emotional thesis.", theme: "Integrity", classification: [], discussion_value: 91, emotional_weight: 94, technical_craft: 86 },
    { id: "kb2", bar: "Loyalty's a loaded word", why_important: "Peak wordplay.", theme: "Betrayal", classification: [], discussion_value: 90, emotional_weight: 78, technical_craft: 95 },
  ],
  hottest_bar: {
    bar: "Loyalty's a loaded word in a room full of blanks.",
    score: 96, why_it_wins: "Rare double meaning confirmed.",
    surface_meaning: "Loyalty is risky.", hidden_meaning: "Firearm double entendre.",
    technical_craft: "Dual reading.", viewer_reaction_potential: "High.", youtube_discussion_value: "High.",
  },
  raw_notes: { first_impressions: ["Strong"], major_themes: ["Survival"], possible_title_ideas: [], recurring_motifs: [], best_discussion_points: [], strongest_quotables: [], questions_the_song_raises: [], possible_visual_ideas: [], possible_b_roll_ideas: [], related_songs_artists_themes: [] },
  notebooklm_source_pack: { character_narrator_profile: "Survivor narrator.", vocabulary_glossary: [], cultural_references: ["Financial ledger"], similar_songs_or_comparison_points: [], questions: [{ category: "Meaning", question: "What is the central thesis?" }], podcast_discussion_prompts: [] },
  notebooklm_questions: [{ category: "Meaning", question: "What is the central thesis?" }],
  youtube_ready_angle: { best_youtube_title: "The Line Everyone Missed", alternate_titles: [], hook_opening_line: "One bar reframes the whole record.", main_thesis: "Integrity costs.", three_strongest_talking_points: [], best_quote_to_open_with: "I kept the receipts", best_quote_to_end_with: "God don't answer collect calls", suggested_thumbnail_text: ["THIS BAR EXPLAINS EVERYTHING"] },
};

export const PARSER_FIXTURES: ParserFixture[] = [
  // ── 1. Complete structured payload ─────────────────────────────────────────
  {
    id: "fixture-complete-json",
    label: "1 · Complete export with JSON payload",
    filename: "complete-export.md",
    content: `# The Long Way Home — Ransom Vale

**Artist:** Ransom Vale
**Song:** The Long Way Home

## Lyrics

[Verse 1]
I kept the receipts of every promise that they burned,
counted lessons like a ledger, that's the interest that I earned.

\`\`\`song-soliloquy-json
${JSON.stringify(COMPLETE_JSON_PAYLOAD, null, 2)}
\`\`\`
`,
    expected: { lyricsLinesAtLeast: 2, barCardsAtLeast: 2, keyBarsAtLeast: 2, hasHottestBar: true, parseStatus: "complete" },
  },

  // ── 2. Heading-card markdown ───────────────────────────────────────────────
  {
    id: "fixture-heading-cards",
    label: "2 · Heading-card bar markdown (### Bar N)",
    filename: "heading-cards.md",
    content: `# Fixture Song
**Artist:** Test Artist
**Song:** Heading Cards Test

## Lyrics

[Verse 1]
This is the first lyric line of the song.
This is the second lyric line of the song.

## Key Bars

01. "First key bar here"
02. "Second key bar here"
03. "Third key bar here"

## Hottest Bar

> "The hottest line of the whole track."

**Score:** 88
**Why It Wins:** Perfect double meaning.

### Bar 1
"The opening bar sets the tone for everything."
**BREAKDOWN:** The artist establishes the core metaphor upfront.
**DEEPER READ:** The financial language signals the whole song's thesis.
**TECHNICAL NOTES:** Internal rhyme on burned/earned.
**WHY IT HITS:** Thesis delivered in two lines.

### Bar 2
"Loyalty's a loaded word in a room full of blanks."
**BREAKDOWN:** Loyalty is dangerous with empty people.
**DEEPER READ:** Loaded/blanks double entendre — firearms and emptiness.
**TECHNICAL NOTES:** Pun confirmed by military salute in next line.
**WHY IT HITS:** Rare true double meaning.
`,
    expected: { lyricsLinesAtLeast: 2, barCardsAtLeast: 2, keyBarsAtLeast: 3, hasHottestBar: true, parseStatus: "partial" },
  },

  // ── 3. Labeled-block markdown ──────────────────────────────────────────────
  {
    id: "fixture-labeled-blocks",
    label: "3 · Labeled-block markdown (BAR:/BREAKDOWN:)",
    filename: "labeled-blocks.md",
    content: `**Artist:** Sample Artist
**Song:** Labeled Blocks Song

## Lyrics

[Intro]
Opening line of the song right here.
Second line of the intro section.

[Verse 1]
Third lyric line here now.

## Bar Analysis

BAR: "Opening bar sets the whole tone."
BREAKDOWN: The artist opens with a metaphor.
DEEPER READ: Financial conceit extends across the verse.
TECHNICAL NOTES: Internal rhyme.
WHY IT HITS: Thesis in two lines.

BAR: "Second bar with a clever turn."
BREAKDOWN: Pivot moment in the narrative.
DEEPER READ: The brother metaphor signals identity dissolution.
TECHNICAL NOTES: Mirror/glass semantic cluster.
WHY IT HITS: Instantly visual.

## Key Bars

01. "Opening bar sets the whole tone."
02. "Second bar with a clever turn."

## Hottest Bar

> "Second bar with a clever turn."
**Score:** 82
**Why It Wins:** Strong visual, clean punchline.
`,
    expected: { lyricsLinesAtLeast: 3, barCardsAtLeast: 2, keyBarsAtLeast: 2, hasHottestBar: true, parseStatus: "partial" },
  },

  // ── 4. TXT with JSON markers ───────────────────────────────────────────────
  {
    id: "fixture-txt-json",
    label: "4 · TXT file with plain JSON markers",
    filename: "export.txt",
    content: `Song Soliloquy Export
Artist: TXT Artist
Song: JSON In TXT

SONG_SOLILOQUY_JSON_START
${JSON.stringify({
  ...COMPLETE_JSON_PAYLOAD,
  metadata: { ...COMPLETE_JSON_PAYLOAD.metadata, artist: "TXT Artist", song: "JSON In TXT" },
}, null, 2)}
SONG_SOLILOQUY_JSON_END
`,
    expected: { lyricsLinesAtLeast: 2, barCardsAtLeast: 2, keyBarsAtLeast: 2, hasHottestBar: true, parseStatus: "complete" },
  },

  // ── 5. Metadata-only ───────────────────────────────────────────────────────
  {
    id: "fixture-metadata-only",
    label: "5 · Metadata-only file (no lyrics/bars)",
    filename: "metadata-only.md",
    content: `**Artist:** Only Metadata
**Song:** No Content
**Producer:** Unknown
**Project:** Test Album
**Release Date:** 2024-01-01
**Overall Mood:** neutral
`,
    expected: { lyricsLinesAtLeast: 0, barCardsAtLeast: 0, keyBarsAtLeast: 0, hasHottestBar: false, parseStatus: "metadata_only" },
  },

  // ── 6. Malformed JSON payload ──────────────────────────────────────────────
  {
    id: "fixture-malformed-json",
    label: "6 · Malformed JSON payload (invalid JSON block)",
    filename: "malformed-json.md",
    content: `**Artist:** Malformed Artist
**Song:** Broken JSON Song

## Lyrics

[Verse 1]
This lyric line should still be extracted.
Even with a broken JSON block.

\`\`\`song-soliloquy-json
{ "schema_version": "song-soliloquy/v1", INVALID JSON HERE...
  "metadata": { broken }
\`\`\`
`,
    expected: { lyricsLinesAtLeast: 2, barCardsAtLeast: 0, keyBarsAtLeast: 0, hasHottestBar: false, parseStatus: "metadata_only" },
  },

  // ── 7. Oversized lyrics ────────────────────────────────────────────────────
  {
    id: "fixture-oversized-lyrics",
    label: "7 · Oversized lyrics file (200+ lines)",
    filename: "oversized-lyrics.md",
    content: `**Artist:** Epic Artist
**Song:** The Long Song

## Lyrics

[Long Verse]
${Array.from({ length: 210 }, (_, i) => `Line ${i + 1} of the very long song.`).join("\n")}
`,
    expected: { lyricsLinesAtLeast: 200, barCardsAtLeast: 0, keyBarsAtLeast: 0, hasHottestBar: false, parseStatus: "metadata_only" },
  },

  // ── 8. Tricky mid-line words ───────────────────────────────────────────────
  {
    id: "fixture-tricky-words",
    label: "8 · Lyrics with 'Song:' / 'Artist:' mid-line (must be accepted)",
    filename: "tricky-words.md",
    content: `**Artist:** Tricky Artist
**Song:** Mid Line Test

## Lyrics

[Verse 1]
This line talks about a Song: that never ends.
Artist: what a concept, performing for the crowd.
Producer: of their own destiny, standing tall.
The word Song is fine mid-sentence without a colon.
Artist without colon is also fine here.
Six lines should all be accepted as real lyrics.
`,
    expected: {
      lyricsLinesAtLeast: 6,
      barCardsAtLeast: 0,
      keyBarsAtLeast: 0,
      hasHottestBar: false,
      parseStatus: "metadata_only",
      rejectsShouldBeZero: true,
    },
  },
];

# Poetic Piction

**The visual-interpretation engine for Song Soliloquy.**

Poetic Piction is the **SIGHT** layer in the Song Soliloquy three-engine system:

```text
LYRIC SOURCE
  -> SONG SOLILOQUY / SUPPORT
  -> POETIC PICTION / SIGHT
  -> AFTER EFFECTS / MOTION
```

Song Soliloquy establishes what the writing supports. Poetic Piction translates that supported meaning into a visual system. After Effects / Motion Director determines how that visual understanding moves.

## Governing rule

> **The writing determines the visual. The visual never becomes evidence for the writing.**

Poetic Piction may clarify, stage, compare, or dramatize a supported reading. It must not create a metaphor, entendre, reference, rhyme relationship, or bar connection and then treat the visual invention as proof that the reading exists.

## Source integrity

Poetic Piction inherits the Song Soliloquy source-lock rules:

- Preserve supplied lyric wording, punctuation, capitalization, section identity, and line order.
- Keep exact phrase-to-line anchoring.
- Keep commentary outside lyric quotations.
- Do not manufacture devices to fill a design.
- Distinguish supported interpretation from possible visual treatment.
- Keep transcript-only pronunciation-dependent rhyme claims provisional until audio is checked.
- If a downstream visual exposes an analytical error, correct the interpretation explicitly rather than silently rewriting the source.

## Shared layout language: Lyric Spine

The **Lyric Spine** is the shared composition language across Poetic Piction.

The sourced lyric remains the dominant visual body. Highlights, labels, branches, connectors, reference panels, image modules, and sound marks attach to exact lyric anchors without rewriting the source.

Sound, meaning, connections, references, and imagery receive separate graphical jobs so the viewer can tell what kind of claim is being made.

## Editorial architecture

Poetic Piction separates five dimensions:

- **Format** — the main editorial question.
- **Scope** — how much source material is used.
- **Sequence** — the reveal order.
- **Treatment** — static board, carousel, motion, or interactive.
- **Canvas** — portrait, vertical, or landscape.

A new combination of scope, sequence, treatment, and canvas does not automatically create a new public format.

## Eight formats

### 1. Bar Anatomy — BA
**Tagline:** See how the bar works.  
**Question:** How do the images and ideas inside this bar work together?  
**Default scope:** single bar  
**Primary layers:** figurative language, images

Keep the exact excerpt centered. Add only the supported callouts needed to explain the bar, then place synthesis outside the quotation.

### 2. Rhyme Map — RM
**Tagline:** Follow the sound.  
**Question:** Which sound units recur, and where do they connect?  
**Default scope:** passage  
**Primary layer:** sound

Use sound-span underlines, rhyme-family colors, A/B/C identifiers, and a compact sound key. Spelling alone is not enough to confirm rhyme.

### 3. Meaning Layers — ML
**Tagline:** One phrase. More than one reading.  
**Question:** What distinct meanings are supported by the same wording?  
**Default scope:** single bar  
**Primary layers:** entendres, images

Anchor one exact phrase and branch it to two evidence-backed readings, or three only when all three are supported. Confidence belongs outside the lyric.

### 4. Bar Connections — BC
**Tagline:** Follow the thought.  
**Question:** How does one bar prepare, extend, oppose, or revisit another?  
**Default scope:** couplet  
**Primary layer:** connections

Preserve source order. Use labeled relationships such as Setup -> Payoff, Continuation, Contrast, or Callback.

### 5. Reference Frame — RF
**Tagline:** See what the line points to.  
**Question:** What outside reference makes this wording more meaningful?  
**Default scope:** single bar  
**Primary layers:** references, images

Connect the exact reference-bearing phrase to concise factual context and keep sourced facts separate from interpretation.

### 6. Verse Atlas — VA
**Tagline:** Map the bigger picture.  
**Question:** How do imagery, motifs, and ideas develop across a passage or verse?  
**Default scope:** passage  
**Primary layers:** connections, figurative language, images

Map the lyric in source order across readable zones and connect recurring motifs, perspective shifts, and thematic development.

### 7. Guess the Bar — GB
**Tagline:** Read the picture. Name the bar.  
**Question:** Can the viewer connect a visual interpretation to the source lyric?  
**Default scope:** single bar  
**Sequence:** picture first  
**Primary layer:** images

Open with the visual clue. Reveal the exact lyric, artist, and song together, then show the mapped explanation.

### 8. One Bar, Two Pictures — TP
**Tagline:** Same words. Different visions.  
**Question:** Which of two visual treatments better captures the unchanged lyric?  
**Default scope:** single bar  
**Primary layer:** images

Use one unchanged excerpt with two clearly labeled visual treatments. Two images alone do not establish a double entendre.

## Scopes

- **single-bar** — one musical bar when verified; one transcript line is not automatically one bar.
- **couplet** — two connected bars or a verified two-line unit.
- **passage** — selected multi-line excerpt with source order and omissions made explicit.
- **verse** — complete sourced verse displayed across as much space as readability requires.

## Sequences

### Read First
1. Artist/song credit + exact excerpt
2. Selected annotations
3. Connected imagery/context
4. Complete readable board

### Picture First
1. Visual clue
2. Audience question
3. Exact lyric + artist/song reveal
4. Mapped explanation

### Layer Reveal
1. Artist/song credit + exact excerpt
2. First supported annotation layer
3. Additional supported layers
4. Complete readable board

## Treatments

- **Static Board** — one readable composition.
- **Carousel** — sequence distributed across successive cards.
- **Motion** — reveal order animated, then held long enough to read.
- **Interactive** — optional Sound / Meaning / Connections controls.

## Canvases

- **Portrait:** 4:5 — 1080 × 1350
- **Vertical:** 9:16 — 1080 × 1920
- **Landscape:** 16:9 — 1920 × 1080

Readability has priority over fitting every annotation on one canvas.

## Annotation layers

### Sound
Rhyme-family and recurring-sound markup. Same family keeps the same color within an excerpt, with letters retained so color is not the only cue.

### Figurative Language
Supported metaphor, simile, personification, symbol, or imagery. Device labels remain explicit.

### Entendres
Supported E2/E3 readings. Each reading requires evidence and confidence.

### Connections
Supported structural links such as setup/payoff, continuation, contrast, and callback.

### References
Outside factual context linked to an exact phrase. Facts remain distinct from interpretation.

### Images
Visual modules connected by stems to exact phrase anchors. Images explain supported meaning; they do not create analytical evidence.

## Visual system

Base palette:

- Background: `#0B141A`
- Lyric text: `#F5F1E8`
- Secondary text: `#A8B6BF`
- Figurative language: `#E9B85D`
- Entendres: `#B89CF4`
- Connections: `#D8E0E5`

Sound families:

- A: `#40C4EA`
- B: `#F47682`
- C: `#6DD29B`

## Relationship to Song Soliloquy data

The canonical song-analysis contract remains `song-soliloquy/v1.1`.

Poetic Piction consumes supported material from fields such as:

- `lyrics`
- `bar_analysis`
- `figurative_language`
- `entendres`
- `key_bars`
- `hottest_bar`
- references, themes, and technical notes where available

Poetic Piction should persist its own derivative study/configuration records. Presentation-specific state does not belong in the canonical song object.

## Editorial state

Poetic Piction studies may use:

- `candidate` — generated/unreviewed
- `accepted` — supported/approved
- `rejected` — incorrect/unsuitable
- `unresolved` — plausible but insufficiently supported

## Naming

Public series/format:

```text
Poetic Piction / {Format Name}
```

Source credit:

```text
{Artist} - {Song}
```

Stable study ID:

```text
PP-{three_digit_number}
```

Recommended asset pattern:

```text
pp-{number}-{artist-slug}-{song-slug}-{format-code}-{canvas}-{sequence}-v{revision}.{extension}
```

## Integration boundary

Poetic Piction is a separate visual/editorial layer.

It does **not** replace or modify:

- `spec/SONG_SOLILOQUY_MASTER_SPEC_V5.md`
- `spec/song-soliloquy.schema.json`
- the canonical Song Soliloquy analysis engine

Website, Figma, and motion implementations may render Poetic Piction studies, but they must consume supported analysis rather than generate new analytical truth.

## Motion handoff

Poetic Piction produces the visual structure that After Effects / Motion Director animates.

Every significant motion choice should answer:

> What should the viewer notice, connect, feel, or understand because this moved?

Motion clarifies meaning; it does not add unsupported meaning.

## Machine-readable registry

See `spec/poetic-piction-format-system-v1.json`.

The registry formalizes formats, scopes, sequences, treatments, canvases, layers, relationship types, naming, and quality gates while preserving the source-integrity rules above.

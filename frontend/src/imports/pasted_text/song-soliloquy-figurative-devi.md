# 13. YouTube-Ready Angle Patch

Add a new optional module:

```txt
Best Wordplay / Entendre Moment
```

Fields:

```txt
Best metaphor to discuss
Best double entendre to discuss
Best triple entendre to discuss, if any
Best viewer-rewind moment
Best on-screen visual explanation
Suggested short-form clip hook
```

Example YouTube hooks:

```txt
"This bar has two meanings hiding in plain sight."
"The metaphor in this line explains the whole verse."
"He made one phrase carry three different worlds."
"This is the line you only catch after the second listen."
```

---

# 14. OBS / Live Presentation Patch

Add overlay modes:

```txt
/overlay/song/:slug/metaphor
/overlay/song/:slug/entendre
/overlay/song/:slug/wordplay
```

Overlay cards should be stream-readable:

```txt
BAR
PHRASE
DEVICE TYPE
LAYER 1
LAYER 2
LAYER 3, if present
WHY IT HITS
```

Use the cinematic HUD motion layer:

- Phrase appears first.
- Device badge locks in.
- Layer 1 appears.
- Layer 2 appears.
- Layer 3 appears only if present.
- Final line: “Why it hits.”

Do not show huge paragraphs on stream. Keep overlay text short.

---

# 15. Supabase Patch

Optional table:

```sql
create table if not exists figurative_devices (
  id uuid primary key default gen_random_uuid(),
  song_id uuid references song_analyses(id) on delete cascade,
  bar_id text not null,
  device_type text not null,
  phrase text not null,
  short_explanation text,
  metaphor jsonb,
  entendre_layers jsonb,
  confidence text default 'possible',
  evidence_text text,
  why_it_hits text,
  youtube_value text default 'medium',
  display_priority integer default 100,
  tags text[] default array[]::text[],
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists figurative_devices_song_id_idx
  on figurative_devices(song_id);

create index if not exists figurative_devices_type_idx
  on figurative_devices(device_type);

create index if not exists figurative_devices_confidence_idx
  on figurative_devices(confidence);
```

RLS should follow the same public/draft rules as song analysis content.

---

# 16. Parser Backward Compatibility

The parser must support all older files.

If `figurative_devices` is missing:

```ts
figurative_devices: []
metaphor_score: 0
entendre_score: 0
wordplay_density: 0
```

No old upload should break.

No existing song page should fail.

---

# 17. Search Index Patch

Add searchable fields:

```txt
figurative_device_type
figurative_phrase
metaphor_subject
metaphor_vehicle
entendre_layer_meanings
confidence
wordplay_tags
```

Search examples:

```txt
show all triple entendres
show metaphor bars by Ransom
show bars with weapon metaphors
show confirmed double entendres
show high YouTube value wordplay moments
```

---

# 18. Research Vault Patch

Add category:

```txt
Figurative Language Vault
```

Subcategories:

```txt
Metaphors
Extended metaphors
Double entendres
Triple entendres
Puns
Idioms flipped
Recurring symbols
Artist-specific metaphor patterns
Best YouTube wordplay moments
```

Allow items to be reused across songs, artists, and episodes.

---

# 19. Figma / Builder Patch Prompt

Paste this into Figma Make or the app builder:

```text
Add a Metaphor + Entendre Detection Layer to Song Soliloquy.

First, preserve the existing layout, upload flow, Library, Song Detail page, slug resolver, theme toggle, Supabase path, OBS integration, motion layer, and all current analysis sections. This is an additive feature only.

Song Soliloquy already has general technical notes for wordplay and metaphor, but it needs a structured first-class system for metaphor breakdowns and double/triple entendre breakdowns.

Add a new optional field to each bar analysis called figurative_devices. It should support metaphor, extended metaphor, double_entendre, triple_entendre, pun, symbolism, idiom_flip, and imagery.

For metaphors, show:
- phrase
- subject
- image / vehicle
- shared meaning
- emotional function
- why it works
- confidence

For double entendres, show:
- phrase
- Layer 1: surface meaning
- Layer 2: hidden meaning
- why both meanings work
- confidence
- why it hits

For triple entendres, show:
- phrase
- Layer 1
- Layer 2
- Layer 3
- why all three meanings work
- confidence
- why it hits

Do not force figurative language. If no metaphor or entendre is present, the section should simply remain hidden or show “No major figurative device detected for this bar.”

Add a collapsible FIGURATIVE LANGUAGE panel inside Bar Analysis cards. Add badges for Metaphor, Double Entendre, Triple Entendre, Pun, Symbolism, Idiom Flip. Add confidence badges: Possible, Strong, Confirmed.

Add Bar Explorer filters for Metaphor, Extended Metaphor, Double Entendre, Triple Entendre, Pun, Symbolism, Idiom Flip, High YouTube Value, Confirmed Only, and Possible Interpretations.

Add a Figurative Language Index to NotebookLM export. Add Best Wordplay / Entendre Moment to the YouTube-ready angle. Add OBS overlay modes for metaphor and entendre explanation cards.

Use the existing Midnight Matte / Rose Chrome design system. Do not change the approved layout.

Acceptance criteria:
1. Existing song files without figurative_devices still load.
2. Bar cards can display metaphor breakdowns.
3. Bar cards can display double entendre layers.
4. Bar cards can display triple entendre layers.
5. Triple entendre is not assigned unless three plausible meanings exist.
6. Figurative devices can be filtered in Bar Explorer.
7. Figurative language is included in NotebookLM exports.
8. Best metaphor / best entendre can be used in YouTube-ready angle.
9. OBS overlays can show short metaphor and entendre cards.
10. No upload, Library, Song Detail, Supabase, theme toggle, or OBS functionality is broken.
```

---

# 20. Acceptance Criteria

- Existing uploaded songs still open.
- Song Detail route still resolves by canonical slug.
- Existing analysis files without figurative-device fields still render.
- New analysis files can include metaphor and entendre objects.
- Bar Analysis cards show metaphor cards when present.
- Bar Analysis cards show double entendre layer cards when present.
- Bar Analysis cards show triple entendre layer cards when present.
- Bar Explorer can filter by device type.
- NotebookLM pack includes a Figurative Language Index.
- YouTube-ready angle can surface Best Wordplay / Entendre Moment.
- OBS overlays can show short metaphor/entendre explanations.
- No figurative language is forced when not present.

---

# 21. Build Order

```txt
Phase 1: Schema support + parser defaults
Phase 2: Bar card UI panel
Phase 3: Bar Explorer filters
Phase 4: NotebookLM + YouTube exports
Phase 5: Research Vault indexing
Phase 6: OBS overlay cards
Phase 7: Supabase table, if needed
```

Do not start with Supabase. First prove it works inside one uploaded song page.

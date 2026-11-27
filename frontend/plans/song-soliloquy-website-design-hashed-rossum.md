# Song Soliloquy — Implementation Plan

## Context

Build a premium, dark, cinematic rap-lyric-analysis web app called **Song Soliloquy**
("Where bars become evidence"). It ingests a structured analysis file produced by the
"Song Soliloquy engine" and renders it as an immersive, interactive breakdown: metadata,
annotated lyrics, bar-by-bar analysis, key bars, a spotlight "hottest bar", raw creator
notes, a NotebookLM source pack, a YouTube-ready angle, and a song-connection web.

The scaffold (`src/app/App.tsx`) is currently empty. There is **no `@make-kits` design
system** — the design system is the local **shadcn/Radix component library** in
`src/app/components/ui/` (Button, Card, Dialog, Tabs, Badge, Tooltip, Input, Textarea,
Progress, Accordion, Collapsible, Sheet, Drawer, Select, Checkbox, ScrollArea, Sonner,
Separator, etc.). Available libs: `react-router@7`, `motion`, `recharts`, `lucide-react`.

**Scope for this pass (user chose "core experience, deep"):** a polished, fully-interactive
vertical slice — design foundation + Home + Upload + Library + Song Detail (all sections) +
Connection Web. Research Vault and standalone Bar-Explorer/NotebookLM/YouTube *pages* are
represented as rich sections inside the Detail page (reachable via sticky sidebar); dedicated
standalone routes for them can follow later.

## Design foundation

**Palette (dark, forced):** near-black `#050505`, charcoal `#101010`, card `#151515`,
graphite `#1D1D1D`, burnished gold `#C9A44C`, bronze `#8B6F38`, blood red `#7A1F1F`,
smoke gray `#9A9A9A`, off-white `#F2EEE7`, parchment `#D8C7A1`, gold highlight `#D6B35A`.

- `src/styles/theme.css`: under `.dark` (and by forcing `dark` on the root wrapper) remap the
  existing shadcn tokens to the SS palette — `--background:#050505`, `--card:#151515`,
  `--primary:#C9A44C` (gold) with dark foreground, `--secondary/--muted:#1D1D1D`,
  `--destructive:#7A1F1F`, `--foreground:#F2EEE7`, `--border` a low-opacity gold/gray, `--ring`
  gold. Add raw SS custom props (`--ss-gold`, `--ss-bronze`, `--ss-red`, `--ss-parchment`,
  `--ss-smoke`, etc.) and font-family vars. Add a couple utility classes (`.font-display`,
  `.font-mono-meta`). This is justified — the user requested a specific design style.
- `src/styles/fonts.css`: add Google Fonts `@import` at top — **Playfair Display** (display
  serif), **Inter** (body sans), **IBM Plex Mono** (metadata/labels). Wire to `--font-*` vars.
- The root wrapper in `App.tsx` gets `className="dark"` so all shadcn components inherit.

**Atmosphere component** `components/atmosphere/BackgroundTexture.tsx`: layered fixed-position
CSS — radial smoke-glow gradients, a faint SVG-noise grain overlay (data-URI), and a very
low-opacity animated waveform/frequency SVG. Reused on every page behind content.

## Data layer (mock, schema-accurate)

Schema mirrors the brief's JSON (metadata, lyrics[], bar_analysis[], raw_notes, key_bars[],
hottest_bar, notebooklm_source_pack, youtube_ready_angle) plus derived scores.

- `src/app/data/types.ts` — TypeScript interfaces for the full analysis package.
- `src/app/data/demoAnalyses.ts` — 3 fully-populated demo songs using **original placeholder
  lyrics/analysis** (no real copyrighted lyrics), each with tagged bars, a hottest bar, meters
  (Emotional Weight, Technical Density, Cultural Reference Density, Storytelling Clarity,
  Rewind Factor), themes, references, and connection edges for the web.
- `src/app/lib/parseAnalysis.ts` — normalizes an uploaded `.json` into the schema; for
  `.md/.txt/.docx/.pdf` returns a graceful mock parse (demo payload) with the same shape.
- `src/app/store/AnalysisStore.tsx` — React context: in-memory list seeded with demo songs,
  `addAnalysis()`, `getById()`, plus creator-scratchpad / saved-notes state used across sections.

## Routing & shell

Use `react-router@7` (`createBrowserRouter` or `<BrowserRouter>` in `App.tsx`).

Routes: `/` Home · `/upload` Upload · `/library` Library · `/song/:id` Detail ·
`/song/:id/connections` Connection Web.

`components/shell/AppShell.tsx` — top nav (serif logo "Song Soliloquy" + pen-nib/waveform mark,
links Upload / Library / Demo, tagline), `<Outlet/>`, footer. Wraps every route over
`BackgroundTexture`. `components/shell/MobileNav.tsx` — bottom tab bar (Overview/Bars/Key/Hot/Export)
shown on the Detail page at mobile width.

## Pages & key components

All new files under `src/app/components/`. Every UI element uses the shadcn `ui/*` primitives;
custom pieces are composed from them + SS tokens.

**Home** `pages/Home.tsx` — cinematic hero (title, tagline, subtitle, `Upload Breakdown File`
+ `View Demo Analysis` CTAs), floating dashboard-preview mockup with glowing annotation callouts
(Motion), 3 "What It Does" cards, "Built for Creators" audience row, "Analysis Preview" card,
footer content.

**Upload** `pages/Upload.tsx` + `components/upload/UploadDropzone.tsx` — dark glass card,
dashed dropzone with gold hover glow, drag-and-drop + browse (hidden `<input type=file>`).
State machine: empty → hover → uploading (waveform `Progress`) → parsing (animated checklist:
Metadata/Lyrics/Bar analysis/Key bars/Hottest bar/NotebookLM/YouTube "found") → error (red
`Alert`) → success (View Song Page / Edit Metadata / Upload Another). On success, `addAnalysis()`
then navigate to `/song/:id`.

**Library** `pages/Library.tsx` + `components/library/SongCard.tsx` — search input
(songs/artists/producers/bars/themes), filter pills (Artist/Producer/Mood/Theme/Bar type/Year/
has-NotebookLM/has-YouTube), Grid/List view toggle. Cards: title, artist, producer, project,
date, mood+theme tags, hottest-bar preview, key-bar/reference counts, tiny waveform strip,
gold hover border, "Open Analysis".

**Song Detail** `pages/SongDetail.tsx` — the heart. Three-column desktop
(`grid-cols-[240px_1fr_300px]`), collapses to one column on mobile with bottom nav; scroll-spy
highlights the active section in the left sidebar. Section components under `components/song/`:
- `SongHeader` — title/artist/producer/project/date, mood line, pill tags, action buttons
  (Export NotebookLM Pack, Copy YouTube Outline, Share, Edit Metadata → open modals/toasts).
- `QuickStats` (right panel) — metric cards + visual meters (`MeterBar`) + a **theme radar**
  via recharts `RadarChart`.
- `SongContext` — metadata grid + `NarratorProfile` card.
- `LyricsSection` — annotated-manuscript column; each bar clickable → opens a `Sheet` side panel
  (Breakdown / Deeper Read / Technical Notes / Why It Hits / tags / copy quote). Key bars = gold
  underline, hottest = flame badge, references = dotted underline, emotional = red side marker,
  technical = blue-gray, philosophical = parchment. Toggle: Clean / Annotated / Performance view.
- `BarAnalysis` — filterable/searchable list of `BarCard`s (collapsible sections, bar-type
  badges, Copy / Save to Notes / Add to YouTube Script / Add to NotebookLM buttons via toasts).
- `KeyBars` — ranked cards with gold `01/02/03` numbering, why-it-matters, scores.
- `HottestBar` — dramatic spotlight card: gold-foil border, red glow, waveform bg, large quote
  marks, score, Why It Wins / Surface / Hidden / Technical / Reaction / YT value, action buttons.
- `RawNotes` — sticky-note board (First Impressions, Themes, Title Ideas, Motifs, etc.) + a
  Creator Scratchpad with pin targets (Intro/Main/Outro/Thumbnail/Shorts).
- `NotebookPack` — clean collapsible document sections + Copy/Download-Markdown/Copy-Questions
  buttons (client-side blob download for markdown).
- `NotebookQuestions` — question cards grouped Meaning/Craft/Culture/Creator-Use with copy.
- `YoutubeAngle` — creator-control-room: best title + alternates, hook, thesis, 3 talking points,
  open/close quotes, punchy thumbnail-text options; Copy Video Outline / Create Shorts Hooks.
- `SimilarSongs` — connection cards linking to `/song/:id/connections`.

**Connection Web** `pages/ConnectionWeb.tsx` + `components/connections/NodeGraph.tsx` — dark SVG
node graph (custom, no extra dep): center = current song, surrounding song/artist/producer/theme/
reference/sample/mood nodes with subtle Motion drift; clicking a node opens a `Sheet` drawer
explaining the connection ("Shared theme: betrayal", "Same producer", etc.).

**Modals** `components/modals/` — `ExportModal` (Dialog: format + include-checkboxes + Export/
Copy/Cancel), `EditMetadataModal`, `ShareModal`. Copy actions use Sonner `toast`.

## Shared UI atoms

`components/common/` — `Meter.tsx` (labeled progress meter), `Tag.tsx` (theme/mood/bar-type/
reference pills with color coding), `WaveStrip.tsx` (mini SVG waveform), `SectionHeading.tsx`,
`GoldButton` variants via existing `Button`. Keep raw hex out of components — reference SS
tokens defined once in `theme.css`.

## Verification

The Vite dev server is already running (do **not** start it). After implementation:
1. Load `/` — hero renders, textures visible, dark theme + fonts applied, CTAs navigate.
2. `/upload` — drag/browse a `.json` matching the schema (and a non-JSON file): watch
   uploading→parsing checklist→success, then land on `/song/:id`.
3. `/library` — search + filters narrow cards; Open Analysis navigates.
4. `/song/:id` — scroll-spy sidebar, click a lyric bar → side panel; toggle lyric views; filter
   bar cards; hottest-bar spotlight; open Export/Edit/Share modals; copy buttons fire toasts;
   markdown download works.
5. `/song/:id/connections` — nodes drift, clicking opens the connection drawer.
6. Resize to mobile — single column + bottom nav; lyric panel becomes a bottom sheet.
7. Confirm no console errors and no real copyrighted lyrics are used.

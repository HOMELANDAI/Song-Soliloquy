Fix the Song Soliloquy bug where different uploaded song pages display the same lyrics and analysis content.

The screenshots show that Sloth, Tears From a Third Eye, and Beautiful Gravesites have different song headers but the Lyrics panel repeats the same placeholder-looking lines. This means route resolution and title metadata are working, but per-song content extraction or render binding is broken.

Treat this as a content integrity and parser fallback bug, not a visual design issue and not a slug routing issue.

Do not change the approved layout, theme toggle, OBS integration, motion layer, Live Studio, Supabase plan, or overall visual system.

Implement a strict per-song content integrity patch:

1. Remove demo/default fallback content from uploaded songs.
   Demo lyrics, demo bar analysis, demo key bars, and demo hottest bars may only be used in Demo mode or explicitly marked demo records. Uploaded songs must never inherit DEMO_ANALYSIS, DEFAULT_SONG_CONTENT, SAMPLE_LYRICS, or mock bars.

2. Audit upload parsing and normalization.
   Search for any fallback pattern like:
   - parsed.lyrics || DEMO_ANALYSIS.lyrics
   - parsed.barAnalysis || DEMO_ANALYSIS.barAnalysis
   - parsed.keyBars || DEMO_ANALYSIS.keyBars
   - parsed.hottestBar || DEMO_ANALYSIS.hottestBar
   - { ...parsedSong, ...defaultSong }
   - demoSongs[0]
   - sampleLyrics
   - placeholderLyrics
   Replace these with strict empty arrays/nulls plus parser warnings for uploaded records.

3. Add a new utility called contentIntegrity.ts with:
   - hashText(input)
   - hashLyrics(lyrics)
   - hashSongContent(song)
   - detectDemoFallbackLeak(song)
   - validateUploadedSongContent(song)
   - buildContentWarnings(song, allSongs)

4. Every saved uploaded song record must include:
   - sourceFilename
   - rawMarkdown
   - rawMarkdownHash
   - lyricsHash
   - barAnalysisHash
   - contentHash
   - parserWarnings[]
   - parseStatus: "complete" | "partial" | "failed"
   - isDemo: false

5. Add duplicate-content detection.
   If two different uploaded songs have different canonicalSlug values but the same lyricsHash and the same barAnalysisHash, flag them with:
   "Possible content fallback or duplicate parse detected."
   Do not block saving, but show a warning in admin/debug mode.

6. Fix SongDetailContent rendering so every section receives the resolved song object directly.
   The header, lyrics, bar analysis, key bars, hottest bar, raw notes, NotebookLM pack, YouTube angle, context cards, and figurative language modules must all read from the same resolved song object.

7. Add component keys to prevent stale state across song pages:
   - SongDetailContent key={song.canonicalSlug}
   - LyricsPanel key={`${song.canonicalSlug}:lyrics`}
   - BarAnalysisSection key={`${song.canonicalSlug}:bars`}
   - KeyBarsSection key={`${song.canonicalSlug}:keybars`}
   - HottestBarSection key={`${song.canonicalSlug}:hottest`}

8. Reset selected lyric/bar state on song change.
   If SongDetail has selectedBarId, activeSection, selectedQuote, or selectedAnalysis state, reset song-specific state when canonicalSlug changes.

9. Improve Markdown lyrics extraction.
   The parser should extract from headings in this priority:
   - ## Lyrics
   - # Lyrics
   - [Lyrics] / lyrics section if present
   - lines between Lyrics and the next major heading
   - verse blocks such as [Verse], [Verse 1], [Intro], [Hook], [Chorus], [Outro]

10. Improve bar-analysis extraction.
   Parse repeated blocks with labels:
   - BAR:
   - BREAKDOWN:
   - DEEPER READ:
   - TECHNICAL NOTES:
   - WHY IT HITS:
   Do not generate fake bar analysis if blocks are missing. Store empty array and parser warning instead.

11. Add an Upload Parse Preview screen before saving.
   After a file is uploaded, show parsed fields:
   - Title
   - Artist
   - Canonical slug
   - Lyrics lines detected
   - Bar analysis cards detected
   - Key bars detected
   - Hottest bar detected
   - Parser warnings
   Include buttons:
   - Save Analysis
   - Cancel
   - View Raw Extract
   This ensures we can see if the parser captured the correct lyrics before it enters Library.

12. Add a temporary Content Debug panel to SongDetail admin/debug mode.
   Show:
   - canonicalSlug
   - sourceFilename
   - rawMarkdownHash
   - lyricsHash
   - barAnalysisHash
   - contentHash
   - parseStatus
   - parserWarnings
   - first 5 extracted lyric lines
   - first 3 bar-analysis bar quotes
   - isDemo

13. Add a Clear Uploaded Preview Cache button that clears older polluted records:
   - song-soliloquy.uploadedSongs.v1
   - ss_uploaded_analyses
   Then return the user to /upload.

14. Add migration/repair on getUploadedSongAnalyses().
   On first read, re-parse rawMarkdown for existing uploaded songs. If a record has placeholder/demo lyrics or identical lyricsHash to a known demo record, re-extract lyrics and analysis from rawMarkdown. If rawMarkdown is missing, mark parseStatus as partial and show a warning.

15. Add tests/acceptance checks.
   Upload three different Song Soliloquy Markdown files. Confirm:
   - The titles are different.
   - The canonical slugs are different.
   - The first five lyric lines are different unless the actual files are identical.
   - lyricsHash differs across different songs.
   - Bar analysis differs across different songs.
   - Library click opens the correct song page.
   - Refresh does not replace uploaded content with demo content.

Acceptance criteria:
1. Sloth, Tears From a Third Eye, and Beautiful Gravesites no longer show the same lyric block unless the uploaded files actually contain the same lyrics.
2. Uploaded song content never falls back to demo lyrics or demo analysis.
3. SongDetail renders all sections from the resolved song object only.
4. Upload Parse Preview shows the correct extracted lyric lines before save.
5. Content Debug shows unique lyricsHash/contentHash for different songs.
6. Parser warnings appear instead of silently filling missing content with placeholders.
7. Old polluted localStorage records can be repaired or cleared.
8. Existing visual layout remains unchanged.
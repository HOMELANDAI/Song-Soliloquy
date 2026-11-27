import type { SongAnalysis } from "../data/types";

/** Build the NotebookLM-style markdown source pack. */
export function toSourcePack(a: SongAnalysis): string {
  const m = a.metadata;
  const lines: string[] = [];
  lines.push(`# ${m.song} — ${m.artist}`);
  lines.push("");
  lines.push(`> ${a.hottest_bar.bar}`);
  lines.push("");
  lines.push("## Song Metadata");
  lines.push(`- Artist: ${m.artist}`);
  lines.push(`- Producer: ${m.producer}`);
  lines.push(`- Project: ${m.project}`);
  lines.push(`- Release date: ${m.release_date}`);
  lines.push(`- Track: #${m.track_number}`);
  lines.push(`- Overall mood: ${m.overall_mood}`);
  lines.push(`- Narrative perspective: ${m.narrative_perspective}`);
  lines.push("");
  lines.push("## Main Themes");
  m.main_themes.forEach((t) => lines.push(`- ${t}`));
  lines.push("");
  lines.push("## Narrator Profile");
  lines.push(a.notebook_pack.character_narrator_profile);
  lines.push("");
  lines.push("## Lyrics");
  a.lyrics.forEach((sec) => {
    lines.push(`### ${sec.section}`);
    sec.lines.forEach((l) => lines.push(l.text));
    lines.push("");
  });
  lines.push("## Bar-by-Bar Analysis");
  a.bar_analysis.forEach((b) => {
    lines.push(`### ${b.bar}`);
    lines.push(`**Breakdown:** ${b.breakdown}`);
    lines.push(`**Deeper Read:** ${b.deeper_read}`);
    lines.push(`**Technical Notes:** ${b.technical_notes}`);
    lines.push(`**Why It Hits:** ${b.why_it_hits}`);
    lines.push("");
  });
  lines.push("## Hottest Bar");
  lines.push(`> ${a.hottest_bar.bar}`);
  lines.push(`Score: ${a.hottest_bar.score}/100 — ${a.hottest_bar.why_it_wins}`);
  lines.push("");
  lines.push("## Vocabulary / Glossary");
  a.notebook_pack.vocabulary_glossary.forEach((g) =>
    lines.push(`- **${g.term}**: ${g.definition}`)
  );
  lines.push("");
  lines.push("## Questions for NotebookLM");
  a.notebook_pack.questions.forEach((q) => lines.push(`- [${q.category}] ${q.question}`));
  lines.push("");
  lines.push("## Podcast Discussion Prompts");
  a.notebook_pack.podcast_discussion_prompts.forEach((p) => lines.push(`- ${p}`));
  return lines.join("\n");
}

/** Build a compact YouTube video outline. */
export function toYoutubeOutline(a: SongAnalysis): string {
  const y = a.youtube_angle;
  const lines: string[] = [];
  lines.push(`TITLE: ${y.best_youtube_title}`);
  lines.push(`HOOK: ${y.hook_opening_line}`);
  lines.push(`THESIS: ${y.main_thesis}`);
  lines.push("");
  lines.push("TALKING POINTS:");
  y.three_strongest_talking_points.forEach((p, i) =>
    lines.push(`  ${i + 1}. [${p.kind}] ${p.text}`)
  );
  lines.push("");
  lines.push(`OPEN WITH: "${y.best_quote_to_open_with}"`);
  lines.push(`CLOSE WITH: "${y.best_quote_to_end_with}"`);
  lines.push("");
  lines.push("THUMBNAIL OPTIONS:");
  y.suggested_thumbnail_text.forEach((t) => lines.push(`  - ${t}`));
  return lines.join("\n");
}

export function toNotebookQuestions(a: SongAnalysis): string {
  return a.notebook_pack.questions
    .map((q) => `[${q.category}] ${q.question}`)
    .join("\n");
}

/** Figurative Language Index for NotebookLM — v3.1 */
export function toFigurativeIndex(a: SongAnalysis): string {
  const lines: string[] = [];
  lines.push("## Figurative Language Index\n");

  const allDevices = a.bar_analysis.flatMap((b) =>
    (b.figurative_devices ?? []).map((d) => ({ ...d, barQuote: b.bar }))
  );

  if (allDevices.length === 0) {
    lines.push("No figurative devices detected in this analysis.");
    return lines.join("\n");
  }

  const metaphors = allDevices.filter((d) =>
    d.device_type === "metaphor" || d.device_type === "extended_metaphor" || d.device_type === "simile"
  );
  const doubles = allDevices.filter((d) => d.device_type === "double_entendre");
  const triples = allDevices.filter((d) => d.device_type === "triple_entendre");
  const others  = allDevices.filter((d) =>
    !["metaphor", "extended_metaphor", "simile", "double_entendre", "triple_entendre"].includes(d.device_type)
  );

  if (metaphors.length > 0) {
    lines.push("### Metaphors\n");
    metaphors.forEach((d) => {
      lines.push(`- Bar: "${d.barQuote.split("/")[0].trim()}"`);
      lines.push(`  Phrase: "${d.phrase}"`);
      if (d.metaphor) {
        lines.push(`  Subject: ${d.metaphor.subject}`);
        lines.push(`  Image / Vehicle: ${d.metaphor.image_or_vehicle}`);
        lines.push(`  Shared Meaning: ${d.metaphor.shared_meaning}`);
        lines.push(`  Emotional Function: ${d.metaphor.emotional_function}`);
        lines.push(`  Why It Works: ${d.metaphor.why_it_works}`);
      }
      lines.push(`  Confidence: ${d.confidence}\n`);
    });
  }

  if (doubles.length > 0) {
    lines.push("### Double Entendres\n");
    doubles.forEach((d) => {
      lines.push(`- Bar: "${d.barQuote.split("/")[0].trim()}"`);
      lines.push(`  Phrase: "${d.phrase}"`);
      (d.entendre_layers ?? []).forEach((l) => {
        lines.push(`  Layer ${l.layer_number} (${l.label}): ${l.meaning}`);
      });
      lines.push(`  Confidence: ${d.confidence}`);
      lines.push(`  Why It Hits: ${d.why_it_hits}\n`);
    });
  }

  if (triples.length > 0) {
    lines.push("### Triple Entendres\n");
    triples.forEach((d) => {
      lines.push(`- Bar: "${d.barQuote.split("/")[0].trim()}"`);
      lines.push(`  Phrase: "${d.phrase}"`);
      (d.entendre_layers ?? []).forEach((l) => {
        lines.push(`  Layer ${l.layer_number} (${l.label}): ${l.meaning}`);
      });
      lines.push(`  Confidence: ${d.confidence}`);
      lines.push(`  Why It Hits: ${d.why_it_hits}\n`);
    });
  }

  if (others.length > 0) {
    lines.push("### Other Figurative Devices\n");
    others.forEach((d) => {
      lines.push(`- [${d.device_type}] "${d.phrase}" — ${d.short_explanation}`);
      lines.push(`  Confidence: ${d.confidence}, YouTube Value: ${d.youtube_value}\n`);
    });
  }

  lines.push("### Questions For NotebookLM");
  lines.push("- Which bars use the strongest metaphors?");
  lines.push("- Which bars contain layered meanings?");
  lines.push("- Where does the artist use double entendre or triple entendre?");
  lines.push("- Which figurative device most changes how the song should be interpreted?");
  lines.push("- Which layered bar has the highest YouTube discussion value?");

  return lines.join("\n");
}

/** Full NotebookLM source pack — includes figurative language index. */
export function toEnrichedSourcePack(a: SongAnalysis): string {
  return toSourcePack(a) + "\n\n" + toFigurativeIndex(a);
}

export function toStructuredPayload(a: SongAnalysis): string {
  const payload = {
    schema_version: "song-soliloquy/v1",
    metadata: {
      artist: a.metadata.artist, song: a.metadata.song, title: a.metadata.song,
      producer: a.metadata.producer, project: a.metadata.project,
      release_date: a.metadata.release_date, featured_artists: a.metadata.featured_artists,
      track_number: a.metadata.track_number, overall_mood: a.metadata.overall_mood,
      main_themes: a.metadata.main_themes, narrative_perspective: a.metadata.narrative_perspective,
      suggested_url_slug: (a.metadata as any).suggested_url_slug ?? "",
      canonical_slug: (a as any).canonicalSlug ?? (a as any).id ?? "",
    },
    lyrics: a.lyrics, bar_analysis: a.bar_analysis, key_bars: a.key_bars,
    hottest_bar: a.hottest_bar, raw_notes: a.raw_notes,
    notebooklm_source_pack: a.notebook_pack,
    notebooklm_questions: a.notebook_pack?.questions ?? [],
    youtube_ready_angle: a.youtube_angle,
    figurative_language: (a as any).entertainment_layers?.figurative_devices ?? [],
    context_cards: (a as any).entertainment_layers?.context_cards ?? [],
    references: a.notebook_pack?.cultural_references ?? [],
    seo: {}, similar_songs: a.connections?.map((c) => c.label) ?? [],
    tags: a.metadata.main_themes ?? [],
  };
  return ["```song-soliloquy-json", JSON.stringify(payload, null, 2), "```"].join("\n");
}

/** Complete Markdown export: human-readable + machine-readable payload block. */
export function toFullMarkdownExport(a: SongAnalysis): string {
  return [
    toEnrichedSourcePack(a), "", "---", "",
    "<!-- Machine-readable payload for Song Soliloquy upload re-import -->",
    toStructuredPayload(a),
  ].join("\n");
}

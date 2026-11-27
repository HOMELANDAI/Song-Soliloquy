// Shared, robust metadata extraction from Song Soliloquy Markdown files.
// Produces CLEAN title/artist/etc. with all Markdown formatting removed.

export interface ExtractedMetadata {
  title: string;
  artist: string;
  producer: string;
  project: string;
  release_date: string;
  overall_mood: string;
  narrative_perspective: string;
  suggestedSlug: string;
}

/** Strip Markdown formatting from a single value string. */
export function stripMarkdown(input: string): string {
  if (!input) return "";
  let s = input;

  s = s.replace(/`([^`]*)`/g, "$1");          // `code`
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1"); // [text](url) -> text
  s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, "");  // images
  s = s.replace(/\*\*/g, "");                   // bold **
  s = s.replace(/__/g, "");                     // bold __
  s = s.replace(/(^|\s)[*_]([^*_]+)[*_]/g, "$1$2"); // *italic* _italic_
  s = s.replace(/^#{1,6}\s*/g, "");            // leading heading hashes
  s = s.replace(/^[>\-*+]\s+/g, "");           // list / blockquote markers
  s = s.replace(/\*+/g, "");                    // stray asterisks
  s = s.replace(/\s{2,}/g, " ");               // collapse whitespace
  return s.trim().replace(/^[-–—:\s]+|[-–—:\s]+$/g, "").trim();
}

// ── Explicit-field patterns ────────────────────────────────────────────────────

const FIELD_PATTERNS: Array<[RegExp, keyof ExtractedMetadata]> = [
  [/^\s*[-*>]?\s*\**\s*Song\s+Title\s*\**\s*:\s*(.+)$/im,           "title"],
  [/^\s*[-*>]?\s*\**\s*Song\s*\**\s*:\s*(.+)$/im,                   "title"],
  [/^\s*[-*>]?\s*\**\s*Title\s*\**\s*:\s*(.+)$/im,                  "title"],
  [/^\s*[-*>]?\s*\**\s*Track(?:\s+Name)?\s*\**\s*:\s*(.+)$/im,      "title"],
  [/^\s*[-*>]?\s*\**\s*Artist\s*\**\s*:\s*(.+)$/im,                 "artist"],
  [/^\s*[-*>]?\s*\**\s*Performed\s+[Bb]y\s*\**\s*:\s*(.+)$/im,      "artist"],
  [/^\s*[-*>]?\s*\**\s*Producer\s*\**\s*:\s*(.+)$/im,              "producer"],
  [/^\s*[-*>]?\s*\**\s*Produced\s+[Bb]y\s*\**\s*:\s*(.+)$/im,       "producer"],
  [/^\s*[-*>]?\s*\**\s*(?:Album|Project)(?:\/[Pp]roject)?\s*\**\s*:\s*(.+)$/im, "project"],
  [/^\s*[-*>]?\s*\**\s*Release\s*Date\s*\**\s*:\s*(.+)$/im,         "release_date"],
  [/^\s*[-*>]?\s*\**\s*Overall\s*Mood\s*\**\s*:\s*(.+)$/im,         "overall_mood"],
  [/^\s*[-*>]?\s*\**\s*Narrative\s*Perspective\s*\**\s*:\s*(.+)$/im,"narrative_perspective"],
  [/^\s*[-*>]?\s*\**\s*Suggested\s+URL\s+[Ss]lug\s*\**\s*:\s*(.+)$/im, "suggestedSlug"],
  [/^\s*[-*>]?\s*\**\s*(?:Canonical\s+)?URL\s*[Ss]lug\s*\**\s*:\s*(.+)$/im, "suggestedSlug"],
  [/^\s*[-*>]?\s*\**\s*Slug\s*\**\s*:\s*(.+)$/im,                   "suggestedSlug"],
];

/**
 * Extract clean metadata from raw Markdown/text.
 * Explicit "Field: value" lines take priority; the first H1 heading is a
 * fallback for title/artist.
 */
export function extractSongMetadata(rawText: string): ExtractedMetadata {
  const out: ExtractedMetadata = {
    title: "", artist: "", producer: "", project: "",
    release_date: "", overall_mood: "", narrative_perspective: "", suggestedSlug: "",
  };
  if (!rawText) return out;

  // 1. Explicit fields
  for (const [re, key] of FIELD_PATTERNS) {
    if (out[key]) continue;
    const m = rawText.match(re);
    if (m) out[key] = stripMarkdown(m[1]);
  }

  // 2. H1 fallback for title/artist
  if (!out.title || !out.artist) {
    const h1 = rawText.match(/^\s*#\s+(.+)$/m);
    if (h1) {
      const heading = stripMarkdown(h1[1]);
      const parsed = parseHeading(heading);
      if (!out.title && parsed.title) out.title = parsed.title;
      if (!out.artist && parsed.artist) out.artist = parsed.artist;
    }
  }

  return out;
}

/**
 * Parse a combined heading into { title, artist }.
 * Convention: "Song Title - Artist" (title first, artist after the dash).
 * Supports –, —, "by", and "|" separators.
 */
export function parseHeading(heading: string): { title: string; artist: string } {
  const clean = stripMarkdown(heading);

  // "Title by Artist"
  const byMatch = clean.match(/^(.+?)\s+by\s+(.+)$/i);
  if (byMatch) {
    return { title: byMatch[1].trim(), artist: byMatch[2].trim() };
  }

  // "Title - Artist" / "Title – Artist" / "Title — Artist" / "Title | Artist"
  const sepMatch = clean.split(/\s*[-–—|]\s*/);
  if (sepMatch.length >= 2) {
    return {
      title: sepMatch[0].trim(),
      artist: sepMatch.slice(1).join(" - ").trim(),
    };
  }

  // Single value — treat as title only
  return { title: clean.trim(), artist: "" };
}

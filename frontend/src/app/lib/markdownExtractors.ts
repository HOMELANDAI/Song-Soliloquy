/**
 * Song Soliloquy Markdown extractors — v3.5
 *
 * Key fixes vs v3.4:
 *  1. Section context guard — a "Lyrics" sub-heading inside NotebookLM/Source Pack
 *     is no longer mistaken for the actual Lyrics section.
 *  2. Label normalisation — strips #, **, __, trailing colon/dash before matching.
 *  3. Multi-line bar formats — BAR: label on one line, quote on the next, now works.
 *  4. False-positive lyric filter — source-pack prose is never counted as a lyric.
 *  5. Extraction diagnostics — returned alongside every result.
 */
import type {
  LyricSection, BarAnalysis, KeyBar, HottestBar,
  RawNotes, NotebookPack, YoutubeAngle, NotebookQuestion, TalkingPoint,
} from "../data/types";

// ── Heading aliases ───────────────────────────────────────────────────────────

export const SECTION_HEADINGS: Record<string, string[]> = {
  lyrics: [
    "Lyrics", "Song Lyrics", "Full Lyrics", "Lyrics / Excerpts",
    "Lyrics Section",
  ],
  // IMPORTANT: These aliases must ONLY match actual bar-analysis sections.
  // "Key Bars", "Key Bars Detection", "Hottest Bar", "Hottest Bar Detection"
  // are explicitly NOT bar-analysis sections and must never match here.
  barAnalysis: [
    "Bar Analysis",
    "Comprehensive Bar Analysis",
    "Bar-by-Bar Analysis",
    "Complete Bar-by-Bar Breakdown",
    "Bar Analysis Section",
  ],
  keyBars: [
    "Key Bars", "Key Bar Detection", "Key Bars Detection",
    "Key Lines", "Key Moments", "Notable Bars",
  ],
  hottestBar: [
    "Hottest Bar", "Hottest Bar Detection", "Hottest Bar Section",
    "The Hottest Bar", "Hottest Line",
  ],
  rawNotes: ["Raw Notes", "Creator Notes", "Production Notes", "Notes"],
  notebookPack: [
    "NotebookLM Source Pack", "NotebookLM Pack", "Source Pack",
    "Research Pack", "NotebookLM",
  ],
  notebookQuestions: [
    "NotebookLM Questions", "Discussion Questions", "NotebookLM Discussion",
  ],
  youtubeAngle: [
    "YouTube-Ready Angle", "YouTube Angle", "YouTube Ready Angle",
    "YouTube Script", "Video Angle", "Creator Tools", "YouTube",
  ],
  contextCards: [
    "Context Cards", "Did You Know Cards", "Context", "Did You Know",
  ],
  references: [
    "References", "Reference Ledger", "Citations",
    "Cultural References", "Allusions",
  ],
  seo: ["SEO Metadata", "SEO", "Search Metadata", "Tags", "Metadata / Tags"],
  similarSongs: [
    "Similar Songs", "Similar Songs / Comparison Points",
    "Comparison Points", "Related Songs",
  ],
};

/** All known major section headings — used to detect section-context. */
const MAJOR_SECTION_TITLES = [
  ...SECTION_HEADINGS.barAnalysis,
  ...SECTION_HEADINGS.keyBars,
  ...SECTION_HEADINGS.hottestBar,
  ...SECTION_HEADINGS.rawNotes,
  ...SECTION_HEADINGS.notebookPack,
  ...SECTION_HEADINGS.notebookQuestions,
  ...SECTION_HEADINGS.youtubeAngle,
  ...SECTION_HEADINGS.contextCards,
  ...SECTION_HEADINGS.references,
  ...SECTION_HEADINGS.seo,
  ...SECTION_HEADINGS.similarSongs,
  "Song Context", "Song Metadata", "Overview",
].map((s) => s.toLowerCase());

// ── Heading block parser ──────────────────────────────────────────────────────

interface HeadingBlock {
  level: number;
  title: string;
  content: string;
  lineStart: number;
  lineEnd: number;
  /** The nearest ancestor level-1/2 heading, used to detect nesting context. */
  parentTitle: string;
}

export function parseHeadingBlocks(rawText: string): HeadingBlock[] {
  const lines = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const blocks: HeadingBlock[] = [];
  let current: Omit<HeadingBlock, "content" | "lineEnd"> | null = null;
  const contentBuf: string[] = [];
  let parentTitle = "";   // tracks the last level-1 or level-2 heading title

  const flush = (endLine: number) => {
    if (current) {
      blocks.push({
        ...current,
        content: contentBuf.join("\n").trim(),
        lineEnd: endLine - 1,
        parentTitle,
      });
      contentBuf.length = 0;
    }
  };

  lines.forEach((line, idx) => {
    const m = line.match(/^(#{1,6})\s+(.+)$/);
    if (m) {
      flush(idx);
      const level = m[1].length;
      const title = m[2].trim();
      if (level <= 2) parentTitle = title;  // update parent for nested blocks
      current = { level, title, lineStart: idx, parentTitle };
    } else {
      if (current) contentBuf.push(line);
    }
  });
  flush(lines.length);
  return blocks;
}

// ── Section content extractor ─────────────────────────────────────────────────
//
// Returns the block content PLUS diagnostic metadata.

export interface SectionExtractionResult {
  content: string | null;
  headingFound: string | null;
  lineStart: number;
  lineEnd: number;
  parentTitle: string;
}

/**
 * Find the first heading that matches any of `aliases` (case-insensitive).
 * Skips headings that are nested inside a known non-lyrics/non-target major
 * section (e.g. a "Lyrics" sub-heading inside "NotebookLM Source Pack").
 *
 * @param guardMajorSections  When true, reject headings whose parentTitle is
 *   a known non-target major section. Used to prevent cross-contamination.
 */
export function extractSectionWithMeta(
  rawText: string,
  aliases: string[],
  maxLevel = 4,
  guardMajorSections = true
): SectionExtractionResult {
  const empty: SectionExtractionResult = {
    content: null, headingFound: null, lineStart: -1, lineEnd: -1, parentTitle: "",
  };

  const blocks = parseHeadingBlocks(rawText);
  const lowerAliases = aliases.map((a) => a.toLowerCase());

  for (const block of blocks) {
    if (block.level > maxLevel) continue;

    const titleL = block.title.toLowerCase();
    const parentL = block.parentTitle.toLowerCase();

    // Context guard: skip headings nested inside non-target major sections.
    // e.g. "### Lyrics" inside "## NotebookLM Source Pack" is NOT the lyrics.
    if (guardMajorSections && block.level >= 3 && parentL) {
      const parentIsMajorNonTarget =
        MAJOR_SECTION_TITLES.some((ms) => parentL.includes(ms.toLowerCase().split(" ")[0])) &&
        !lowerAliases.includes(parentL);
      if (parentIsMajorNonTarget) continue;
    }

    if (lowerAliases.includes(titleL) && block.content) {
      return { content: block.content, headingFound: block.title, lineStart: block.lineStart, lineEnd: block.lineEnd, parentTitle: block.parentTitle };
    }
  }

  // Fuzzy second pass (partial alias match) — still subject to the guard.
  for (const block of blocks) {
    if (block.level > maxLevel) continue;
    const titleL = block.title.toLowerCase();
    const parentL = block.parentTitle.toLowerCase();

    if (guardMajorSections && block.level >= 3 && parentL) {
      const parentIsMajorNonTarget =
        MAJOR_SECTION_TITLES.some((ms) => parentL.includes(ms.split(" ")[0])) &&
        !lowerAliases.includes(parentL);
      if (parentIsMajorNonTarget) continue;
    }

    // Fuzzy: heading title includes first word of an alias (only for 2-word aliases)
    const fuzzyMatch = lowerAliases.some((a) =>
      a.split(" ").length <= 2 &&
      titleL.includes(a.split(" ")[0].toLowerCase())
    );
    // Hard exclusions: headings that must never be mistaken for bar analysis
    const NEVER_BAR_ANALYSIS = [
      "key bars", "key bar", "hottest bar", "hottest bar detection",
      "key bars detection", "hottest line",
    ];
    if (fuzzyMatch && !NEVER_BAR_ANALYSIS.some((x) => titleL.includes(x)) && block.content) {
      return { content: block.content, headingFound: block.title, lineStart: block.lineStart, lineEnd: block.lineEnd, parentTitle: block.parentTitle };
    }
  }

  return empty;
}

/** Convenience wrapper — returns just the string content. */
export function extractSectionContent(
  rawText: string,
  aliases: string[],
  maxLevel = 4
): string | null {
  return extractSectionWithMeta(rawText, aliases, maxLevel).content;
}

// ── Helper functions ──────────────────────────────────────────────────────────

function stripMd(s: string): string {
  return s
    .replace(/`([^`]*)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*/g, "").replace(/__/g, "")
    .replace(/\*/g, "").replace(/_/g, "")
    .trim();
}

function grabField(block: string, fieldRe: string): string {
  const re = new RegExp(`\\*{0,2}${fieldRe}\\*{0,2}\\s*:?\\s*([^\n]+)`, "i");
  return stripMd((block.match(re)?.[1] ?? "").trim());
}

function grabList(content: string, heading: string): string[] {
  const re = new RegExp(
    `(?:\\*{0,2}${heading}\\*{0,2}\\s*:?\\s*$|^#{1,5}\\s+${heading}\\s*$)([\\s\\S]*?)(?=\\n\\*{0,2}[A-Z]|\\n#{1,5}\\s|$)`,
    "im"
  );
  const m = content.match(re);
  if (!m?.[1]) return [];
  return m[1].split("\n")
    .map((l) => stripMd(l.replace(/^[-*•]\s*/, "").trim()))
    .filter((l) => l.length > 2);
}

// ── Lyric rejection rules — v3.6 ─────────────────────────────────────────────
//
// ANCHORED metadata rejection: only rejects a line when a known metadata
// label appears at the START of the line (with optional bullet/quote prefix)
// followed by a colon or dash.  The keyword appearing mid-line NEVER rejects.
//
// Phrase-based ("source pack", "notebooklm", …) only applies OUTSIDE a
// confirmed Lyrics section.

const METADATA_LABELS_RX = new RegExp(
  "^[-*•>\"'\\s]*" +
  "\\*{0,2}" +
  "(" + [
    "artist", "song title", "song", "title",
    "producer", "featured artist", "project", "album",
    "release date", "canonical slug", "suggested url slug",
    "overall mood", "main themes", "narrative perspective",
  ].join("|") + ")" +
  "\\*{0,2}" +
  "\\s*[:\\-–]",
  "i"
);

// Structural patterns always rejected regardless of context
const STRUCTURAL_REJECT_RX = [
  /^```/,                         // code fence
  /^<!--/,                        // HTML comment
  /^---+\s*$|^\*\*\*+\s*$/,      // horizontal rule
];

/** True if a line starts with an anchored metadata label + colon/dash. */
export function isMetadataFieldLine(line: string): boolean {
  return METADATA_LABELS_RX.test(line.trim());
}

/** True if a line is structural (code fence, comment, rule) — always skip. */
function isStructural(line: string): boolean {
  const t = line.trim();
  return STRUCTURAL_REJECT_RX.some((re) => re.test(t));
}

/**
 * True if the line looks like prose outside a lyrics section:
 * > 140 characters and ends with a sentence-terminal period.
 */
function isProseSentenceOutsideLyrics(line: string): boolean {
  const t = line.trim();
  return t.length > 140 && /\.$/.test(t);
}

// Used only OUTSIDE the confirmed Lyrics section (e.g. free-text fallback).
const OUTER_PROSE_PREFIXES = [
  "this source pack",
  "the provided lyrics",
  "this analysis",
  "this song breakdown",
  "notebooklm",
  "questions notebooklm",
  "suggested podcast",
  "source pack is built",
  "bar-by-bar analysis",
  "song metadata",
  "song context",
];

function isProseLineOutsideLyrics(line: string): boolean {
  const lower = line.toLowerCase().trim();
  return OUTER_PROSE_PREFIXES.some((p) => lower.startsWith(p));
}

// ── Rejection reason type ─────────────────────────────────────────────────────

export interface RejectedLyricCandidate {
  lineNumber: number;
  text: string;
  rule: "anchored-metadata" | "structural" | "prose-outside-lyrics" | "prose-prefix-outside";
}

// ── Lyrics extraction ─────────────────────────────────────────────────────────

export interface LyricsExtractionResult {
  sections: LyricSection[];
  warnings: string[];
  detectedHeading: string | null;
  sectionStartLine: number;
  sectionEndLine: number;
  rejectedCandidates: string[];           // kept for backward compat
  rejectedWithReasons: RejectedLyricCandidate[];
  acceptedLyricLines: number;
  firstFiveAcceptedLines: string[];
}

export function extractLyricsFromText(rawText: string): LyricsExtractionResult {
  const warnings: string[] = [];
  const rejectedCandidates: string[] = [];
  const rejectedWithReasons: RejectedLyricCandidate[] = [];

  const meta = extractSectionWithMeta(rawText, SECTION_HEADINGS.lyrics, 4, true);

  const rawLines = rawText.split("\n");
  // Offset to convert section-content line index → document line number
  const sectionOffset = meta.lineStart >= 0 ? meta.lineStart + 1 : 0;

  const reject = (lineIdx: number, text: string, rule: RejectedLyricCandidate["rule"]) => {
    rejectedCandidates.push(text);
    rejectedWithReasons.push({ lineNumber: sectionOffset + lineIdx, text, rule });
  };

  if (!meta.content) {
    warnings.push(
      "No Lyrics section found. Valid headings: # Lyrics, ## Lyrics, or \"[Song Title] Lyrics\". " +
      "Only Markdown headings start sections — inline mentions of 'lyrics' inside prose are ignored."
    );
    return {
      sections: [], warnings, detectedHeading: null,
      sectionStartLine: -1, sectionEndLine: -1,
      rejectedCandidates, rejectedWithReasons,
      acceptedLyricLines: 0, firstFiveAcceptedLines: [],
    };
  }

  const sections: LyricSection[] = [];
  let lineId = 0;
  let currentLabel = "Lyrics";
  let lineBuf: { raw: string; idx: number }[] = [];

  const flush = () => {
    const accepted: string[] = [];
    for (const { raw, idx } of lineBuf) {
      const l = raw.trim();
      if (!l) continue;
      if (isStructural(l)) { reject(idx, l, "structural"); continue; }
      if (isMetadataFieldLine(l)) { reject(idx, l, "anchored-metadata"); continue; }
      // Inside the confirmed Lyrics section we accept everything else —
      // no source-pack substring filters here.
      accepted.push(l);
    }
    if (accepted.length > 0) {
      sections.push({
        section: currentLabel,
        lines: accepted.map((text) => ({ id: `l-${++lineId}`, text })),
      });
    }
    lineBuf = [];
  };

  const contentLines = meta.content.split("\n");
  contentLines.forEach((raw, idx) => {
    const l = raw.trim();
    const sectionMatch = l.match(/^\[([^\]]+)\]\s*$/);
    if (sectionMatch) { flush(); currentLabel = sectionMatch[1].trim(); return; }
    lineBuf.push({ raw, idx });
  });
  flush();

  // Fallback: if section found but no [Section] markers, treat all lines as lyrics
  if (sections.length === 0 && meta.content.trim()) {
    const accepted: string[] = [];
    contentLines.forEach((raw, idx) => {
      const l = raw.trim();
      if (!l || l.startsWith("#")) return;
      if (isStructural(l)) { reject(idx, l, "structural"); return; }
      if (isMetadataFieldLine(l)) { reject(idx, l, "anchored-metadata"); return; }
      // Still inside the Lyrics section — accept even prose-shaped lines
      accepted.push(l);
    });
    if (accepted.length > 0) {
      sections.push({
        section: "Lyrics",
        lines: accepted.map((text) => ({ id: `l-${++lineId}`, text })),
      });
    }
  }

  const acceptedLyricLines = sections.flatMap((s) => s.lines).length;
  const firstFiveAcceptedLines = sections.flatMap((s) => s.lines).slice(0, 5).map((l) => l.text);

  if (rejectedWithReasons.length > 0) {
    warnings.push(
      `Rejected ${rejectedWithReasons.length} line(s): ` +
      rejectedWithReasons.map((r) => `"${r.text.slice(0, 40)}…" (${r.rule})`).slice(0, 3).join("; ") +
      (rejectedWithReasons.length > 3 ? ` … and ${rejectedWithReasons.length - 3} more.` : "")
    );
  }
  if (acceptedLyricLines === 0) {
    warnings.push("Lyrics heading found but no lyric lines were accepted after filtering.");
  }

  return {
    sections, warnings,
    detectedHeading: meta.headingFound,
    sectionStartLine: meta.lineStart,
    sectionEndLine: meta.lineEnd,
    rejectedCandidates,
    rejectedWithReasons,
    acceptedLyricLines,
    firstFiveAcceptedLines,
  };
}

// For backward compat — exported but now only valid outside a lyrics section context
export function isSourcePackProse(line: string): boolean {
  return isProseLineOutsideLyrics(line) || isProseSentenceOutsideLyrics(line);
}
export function shouldRejectLyricLine(line: string): boolean {
  return isMetadataFieldLine(line) || isSourcePackProse(line);
}

// ── Label normalisation for bar blocks ────────────────────────────────────────

const BAR_FIELD_LABELS = ["BAR", "BREAKDOWN", "DEEPER READ", "TECHNICAL NOTES", "WHY IT HITS"] as const;
type BarField = typeof BAR_FIELD_LABELS[number];

function normaliseLabel(raw: string): string {
  return raw
    .replace(/^#{1,6}\s+/, "")   // ## heading marks
    .replace(/\*\*/g, "")         // bold **
    .replace(/__/g, "")           // bold __
    .replace(/[—–-]+\s*$/, "")   // trailing dash
    .replace(/:\s*$/, "")         // trailing colon
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function matchBarField(line: string): BarField | null {
  const n = normaliseLabel(line);
  for (const label of BAR_FIELD_LABELS) {
    if (n === label) return label;
    // inline: "**BAR:** "quote"" → normalised gives "BAR"
    if (n.startsWith(label + " ") && n.indexOf(label) === 0) return label;
  }
  return null;
}

function inlineValueAfterLabel(line: string, label: BarField): string {
  // Remove heading marks, bold, the label itself and colon, return remainder
  const cleaned = line
    .replace(/^#{1,6}\s+/, "")
    .replace(/\*\*/g, "")
    .replace(/__/g, "");
  const re = new RegExp(`^\\s*${label.replace(/\s+/g, "\\s+")}\\s*:?\\s*`, "i");
  return cleaned.replace(re, "").trim();
}

// ── Bar analysis extraction ───────────────────────────────────────────────────

export type BarExtractionMode = "labeled_blocks" | "heading_cards" | "none";

export interface BarExtractionResult {
  bars: BarAnalysis[];
  warnings: string[];
  detectedHeading: string | null;
  sectionStartLine: number;
  sectionEndLine: number;
  barLabelsFound: number;
  breakdownLabelsFound: number;
  firstThreeBars: string[];
  barExtractionMode: BarExtractionMode;
  barHeadingsFound: number;
}

// ── Heading-based bar helpers ─────────────────────────────────────────────────

/**
 * Returns true if this heading title looks like a bar card heading:
 * "Bar 1", "BAR 1", "BAR", "Bar 01", "Bar IV", numbered bars, etc.
 * Returns false for section headings like "Bar Analysis" or "Key Bars".
 */
function isBarCardHeading(title: string): boolean {
  const t = title.trim().toLowerCase();
  // Exact "bar" or "bar N" patterns — NOT "bar analysis", "bar by bar", etc.
  if (/^bar\s*\d+\.?\s*$/.test(t)) return true;   // "bar 1", "bar 01"
  if (/^bar\s+[ivxlcdm]+\.?\s*$/i.test(t)) return true; // "bar IV"
  if (/^\d+\.?\s+bar\s*$/.test(t)) return true;   // "1. bar"
  if (t === "bar") return true;                     // just "bar"
  return false;
}

const BAR_FIELD_ALIASES: Record<BarField, string[]> = {
  BAR: [],
  BREAKDOWN: ["BREAKDOWN", "LITERAL MEANING", "PLAIN MEANING"],
  "DEEPER READ": ["DEEPER READ", "DEEPER MEANING", "LAYERED MEANING"],
  "TECHNICAL NOTES": ["TECHNICAL NOTES", "TECHNICAL CRAFT", "CRAFT NOTES", "TECHNICAL"],
  "WHY IT HITS": ["WHY IT HITS", "WHY IT MATTERS", "WHY THIS HITS"],
};

function grabFieldFromContent(content: string, field: BarField): string {
  const aliases = BAR_FIELD_ALIASES[field];
  for (const alias of aliases) {
    // Match bold or plain label, optionally with colon, rest of line or next line(s)
    const re = new RegExp(
      `^\\*{0,2}${alias.replace(/\s+/g, "\\s+")}\\*{0,2}\\s*:?\\s*([^\n]+(?:\n(?![A-Z*#][A-Z*\\s]{2,}:)[^\n]+)*)`,
      "im"
    );
    const m = content.match(re);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

/** Extract bar quote from a block's content (no BAR: label needed). */
function extractBarQuoteFromContent(content: string, headingTitle: string): string {
  // 1. Blockquote: > "text"
  const bq = content.match(/^>\s*(.+)/m);
  if (bq?.[1]) return stripMd(bq[1]).replace(/^[""""]|[""""]$/g, "").trim();

  // 2. Smart/straight quoted string on its own line
  const quoted = content.match(/^[""""]([^""""\n]{5,})[""""]\s*$/m);
  if (quoted?.[1]) return quoted[1].trim();

  // 3. List item with quotes: - "text"
  const bulletQ = content.match(/^[-*]\s*[""""]([^""""\n]{5,})[""""]/m);
  if (bulletQ?.[1]) return bulletQ[1].trim();

  // 4. Bold-wrapped quotes: **"text"**
  const boldQ = content.match(/^\*{1,2}[""""]([^""""\n]{5,})[""""]\*{1,2}/m);
  if (boldQ?.[1]) return boldQ[1].trim();

  // 5. First non-label, non-heading, meaningful line
  const lines = content.split("\n").map((l) => l.trim());
  for (const l of lines) {
    if (!l || l.startsWith("#") || l.startsWith("**") || l.startsWith("---")) continue;
    // Skip lines that look like field labels
    const norm = normaliseLabel(l);
    if (
      BAR_FIELD_LABELS.some((f) => norm === f || norm.startsWith(f + " "))
    ) continue;
    const clean = stripMd(l).replace(/^[""""]|[""""]$/g, "").trim();
    if (clean.length >= 5 && clean.length <= 400) return clean;
  }

  // 6. Fallback: heading title itself (e.g. "Bar 1: 'Quote here'")
  const inTitle = headingTitle.match(/[""""]([^""""]{5,})[""""]/);
  if (inTitle?.[1]) return inTitle[1].trim();

  return "";
}

/** Parse a single bar card block (content under a `### Bar N` heading). */
function parseBarCardBlock(block: HeadingBlock, barId: number): BarAnalysis | null {
  const barText = extractBarQuoteFromContent(block.content, block.title);
  if (!barText) return null;

  return {
    id: `b${barId}`,
    bar:             barText,
    breakdown:       grabFieldFromContent(block.content, "BREAKDOWN"),
    deeper_read:     grabFieldFromContent(block.content, "DEEPER READ"),
    technical_notes: grabFieldFromContent(block.content, "TECHNICAL NOTES"),
    why_it_hits:     grabFieldFromContent(block.content, "WHY IT HITS"),
    tags: [], themes: [], references: [], bar_type: [],
  };
}

/** Scan the WHOLE DOCUMENT for bar card headings (### Bar 1, ### Bar 2, …). */
function extractBarCardsByHeadings(rawText: string): {
  bars: BarAnalysis[]; barHeadingsFound: number;
} {
  const blocks = parseHeadingBlocks(rawText);
  const bars: BarAnalysis[] = [];
  let barHeadingsFound = 0;

  // Headings that indicate we've left the bar section — stop at these.
  const STOP_AT = [
    "key bars", "key bar", "hottest bar", "raw notes", "notebooklm",
    "youtube", "seo", "similar songs", "figurative", "context cards",
    "references", "song context", "song metadata", "appendix",
  ];

  for (const block of blocks) {
    const titleL = block.title.toLowerCase();

    // Stop at major non-bar sections
    if (STOP_AT.some((s) => titleL.includes(s))) continue;

    if (!isBarCardHeading(block.title)) continue;
    barHeadingsFound++;

    const card = parseBarCardBlock(block, bars.length + 1);
    if (card) bars.push(card);
  }

  return { bars, barHeadingsFound };
}

// ── Main extraction function ──────────────────────────────────────────────────

export function extractBarAnalysisFromText(rawText: string): BarExtractionResult {
  const warnings: string[] = [];
  const meta = extractSectionWithMeta(rawText, SECTION_HEADINGS.barAnalysis, 4, false);

  const makeResult = (
    bars: BarAnalysis[],
    mode: BarExtractionMode,
    barLabelsFound = 0,
    breakdownLabelsFound = 0,
    barHeadingsFound = 0
  ): BarExtractionResult => ({
    bars, warnings,
    detectedHeading: meta.headingFound,
    sectionStartLine: meta.lineStart,
    sectionEndLine: meta.lineEnd,
    barLabelsFound, breakdownLabelsFound,
    firstThreeBars: bars.slice(0, 3).map((b) => b.bar),
    barExtractionMode: mode,
    barHeadingsFound,
  });

  // ── Detect false-positive section heading ────────────────────────────────────
  // If the "Bar Analysis section" heading is itself a bar-card title (e.g. "Bar 1"),
  // the fuzzy matcher returned a single bar as the section — scan whole doc instead.
  const headingIsFalsePositive =
    !!meta.headingFound && isBarCardHeading(meta.headingFound);

  if (!meta.content || headingIsFalsePositive) {
    // Try whole-document heading scan
    const { bars, barHeadingsFound } = extractBarCardsByHeadings(rawText);

    if (bars.length > 0) {
      warnings.push(
        `No "Bar Analysis" section heading found. Extracted ${bars.length} bar card(s) ` +
        `from heading-based bar cards (e.g. ### Bar 1).`
      );
      return makeResult(bars, "heading_cards", 0, 0, barHeadingsFound);
    }

    // No bars at all
    warnings.push(
      "No Bar Analysis section or individual bar headings found. " +
      "Include a ## Bar Analysis section or use ### Bar 1 / ### Bar 2 headings. " +
      "For reliable ingestion, export with a structured song-soliloquy-json block."
    );
    return makeResult([], "none", 0, 0, barHeadingsFound);
  }

  // ── Label-based extraction (BAR: / **BAR:** format) ──────────────────────────
  const bars: BarAnalysis[] = [];
  let barLabelsFound = 0;
  let breakdownLabelsFound = 0;

  const contentLines = meta.content.split("\n");
  let currentBar: Partial<BarAnalysis> | null = null;
  let currentField: BarField | null = null;
  const fieldBuf: string[] = [];

  const commitField = () => {
    if (!currentBar || !currentField) return;
    const text = fieldBuf.join("\n").trim().replace(/^[""""]|[""""]$/g, "").trim();
    if (!text) return;
    switch (currentField) {
      case "BAR":             currentBar.bar             = text; break;
      case "BREAKDOWN":       currentBar.breakdown       = text; break;
      case "DEEPER READ":     currentBar.deeper_read     = text; break;
      case "TECHNICAL NOTES": currentBar.technical_notes = text; break;
      case "WHY IT HITS":     currentBar.why_it_hits     = text; break;
    }
    fieldBuf.length = 0;
  };

  const commitBar = () => {
    commitField();
    if (currentBar?.bar) {
      bars.push({
        id: `b${bars.length + 1}`,
        bar:             currentBar.bar,
        breakdown:       currentBar.breakdown       ?? "",
        deeper_read:     currentBar.deeper_read     ?? "",
        technical_notes: currentBar.technical_notes ?? "",
        why_it_hits:     currentBar.why_it_hits     ?? "",
        tags: [], themes: [], references: [], bar_type: [],
      });
    }
    currentBar = null;
    currentField = null;
    fieldBuf.length = 0;
  };

  for (const line of contentLines) {
    const fieldLabel = matchBarField(line);

    if (fieldLabel === "BAR") {
      // Detect: is this a "Bar N" heading used as a label (not a real BAR: label)?
      const normalised = normaliseLabel(line);
      const isBarNumberHeading = /^BAR\s+\d+/.test(normalised) && !line.includes(":");

      if (isBarNumberHeading) {
        // Bar N heading inside section content — switch to heading-card mode
        commitBar();
        barLabelsFound++;
        currentBar = {};
        currentField = "BAR";
        // Don't use the inline value (it's just "N"); leave fieldBuf empty
        // so the NEXT non-label line gets captured as the quote
      } else {
        commitBar();
        barLabelsFound++;
        currentBar = {};
        currentField = "BAR";
        const inline = inlineValueAfterLabel(line, "BAR");
        if (inline) fieldBuf.push(inline);
      }

    } else if (fieldLabel && currentBar) {
      commitField();
      if (fieldLabel === "BREAKDOWN") breakdownLabelsFound++;
      currentField = fieldLabel;
      const inline = inlineValueAfterLabel(line, fieldLabel);
      if (inline) fieldBuf.push(inline);

    } else if (currentBar && currentField) {
      if (line.trim() === "---" || line.trim() === "***") continue;
      fieldBuf.push(line);
    }
  }
  commitBar();

  // ── Fallback to heading-card scan if label mode found nothing ────────────────
  if (bars.length === 0) {
    const { bars: hBars, barHeadingsFound } = extractBarCardsByHeadings(rawText);
    if (hBars.length > 0) {
      warnings.push(
        `Bar Analysis section found (heading: "${meta.headingFound}") but no BAR: labels detected. ` +
        `Extracted ${hBars.length} card(s) via ### Bar N heading-card mode.`
      );
      return makeResult(hBars, "heading_cards", barLabelsFound, breakdownLabelsFound, barHeadingsFound);
    }

    // Both passes failed — give the honest incomplete-export message
    warnings.push(
      `This file contains no bar-analysis content. The export is incomplete — ` +
      `re-export from the analysis engine using the Song Soliloquy contract ` +
      `(song-soliloquy-json block with bar_analysis[] populated).`
    );
    return makeResult([], "none", barLabelsFound, breakdownLabelsFound, 0);
  }

  return makeResult(bars, "labeled_blocks", barLabelsFound, breakdownLabelsFound, 0);
}

// ── Key Bars ──────────────────────────────────────────────────────────────────

export function extractKeyBarsFromText(rawText: string): {
  keyBars: KeyBar[]; warnings: string[];
} {
  const warnings: string[] = [];
  const content = extractSectionContent(rawText, SECTION_HEADINGS.keyBars);
  if (!content) return { keyBars: [], warnings };

  const keyBars: KeyBar[] = [];
  let kid = 0;

  // Numbered: 01. "bar"  or  ### Key Bar 01  or  **01.** "bar"
  const re1 = /^(?:\*{0,2}\d+[.)]\s*\*{0,2}|#{2,5}\s+(?:Key\s+Bar\s+)?\d+[.)]\s*)\s*(.+)/gim;
  let m: RegExpExecArray | null;
  while ((m = re1.exec(content)) !== null) {
    const bar = stripMd(m[1]).replace(/^[""""]|[""""]$/g, "").trim();
    if (bar && bar.length > 5) {
      keyBars.push({
        id: `kb${++kid}`, bar,
        why_important: "", theme: "", classification: [],
        discussion_value: 0, emotional_weight: 0, technical_craft: 0,
      });
    }
  }

  // Fallback: quoted strings
  if (keyBars.length === 0) {
    const re2 = /["""]([^"""]{10,})["""]/g;
    while ((m = re2.exec(content)) !== null) {
      keyBars.push({
        id: `kb${++kid}`, bar: m[1].trim(),
        why_important: "", theme: "", classification: [],
        discussion_value: 0, emotional_weight: 0, technical_craft: 0,
      });
    }
  }

  return { keyBars, warnings };
}

// ── Hottest Bar ───────────────────────────────────────────────────────────────

export function extractHottestBarFromText(rawText: string): {
  hottestBar: HottestBar | null; warnings: string[];
} {
  const warnings: string[] = [];
  const content = extractSectionContent(rawText, SECTION_HEADINGS.hottestBar);
  if (!content) return { hottestBar: null, warnings };

  const blockquoteMatch = content.match(/^>\s*(.+)/m);
  const quoteMatch = content.match(/["""]([^"""]{10,})["""]/);
  const barText = stripMd(
    blockquoteMatch?.[1] ?? quoteMatch?.[1] ??
    content.split("\n").find((l) => l.trim().length > 10)?.trim() ?? ""
  ).replace(/^[""""]|[""""]$/g, "").trim();

  if (!barText) {
    warnings.push("Hottest Bar section found but bar text could not be extracted.");
    return { hottestBar: null, warnings };
  }

  const g = (f: string) => grabField(content, f);
  const scoreStr = g("Score") || g("Hottest Bar Score") || g("Hottest Score");
  const score = Math.min(100, Math.max(0, parseInt(scoreStr, 10) || 0));

  return {
    hottestBar: {
      bar: barText, score,
      why_it_wins:               g("Why It Wins") || g("Why It Won") || "",
      surface_meaning:           g("Surface Meaning") || g("Literal Meaning") || "",
      hidden_meaning:            g("Hidden Meaning") || g("Deeper Meaning") || "",
      technical_craft:           g("Technical Craft") || g("Craft") || "",
      viewer_reaction_potential: g("Viewer Reaction") || g("Reaction Potential") || "",
      youtube_discussion_value:  g("YouTube Value") || g("Discussion Value") || "",
    },
    warnings,
  };
}

// ── Raw Notes ─────────────────────────────────────────────────────────────────

export function extractRawNotesFromText(rawText: string): RawNotes {
  const content = extractSectionContent(rawText, SECTION_HEADINGS.rawNotes);
  const empty: RawNotes = {
    first_impressions: [], major_themes: [], possible_title_ideas: [],
    recurring_motifs: [], best_discussion_points: [], strongest_quotables: [],
    questions_the_song_raises: [], possible_visual_ideas: [],
    possible_b_roll_ideas: [], related_songs_artists_themes: [],
  };
  if (!content) return empty;
  const gl = (h: string) => grabList(content, h);
  return {
    ...empty,
    first_impressions:             gl("First Impressions"),
    major_themes:                  gl("Major Themes"),
    possible_title_ideas:          gl("Title Ideas"),
    recurring_motifs:              gl("Recurring Motifs"),
    best_discussion_points:        gl("Discussion Points"),
    strongest_quotables:           gl("Strongest Quotables") || gl("Quotables"),
    questions_the_song_raises:     gl("Questions"),
    possible_visual_ideas:         gl("Visual Ideas"),
    possible_b_roll_ideas:         gl("B.?Roll Ideas"),
    related_songs_artists_themes:  gl("Related Songs"),
  };
}

// ── NotebookLM Pack ───────────────────────────────────────────────────────────

export function extractNotebookPackFromText(rawText: string): NotebookPack {
  const content =
    extractSectionContent(rawText, SECTION_HEADINGS.notebookPack, 4, false) ??
    extractSectionContent(rawText, SECTION_HEADINGS.notebookQuestions, 4, false) ?? "";

  const empty: NotebookPack = {
    character_narrator_profile: "",
    vocabulary_glossary: [], cultural_references: [],
    similar_songs_or_comparison_points: [], questions: [],
    podcast_discussion_prompts: [],
  };
  if (!content) return empty;

  const questions: NotebookQuestion[] = [];
  for (const line of content.split("\n")) {
    const q = stripMd(line.replace(/^[-*•\d.]\s*/, "")).trim();
    if (q.endsWith("?") && q.length > 10) {
      questions.push({ category: "Meaning", question: q });
    }
  }

  return {
    ...empty,
    character_narrator_profile: grabField(content, "Narrator Profile") || grabField(content, "Character"),
    cultural_references:        grabList(content, "Cultural References"),
    similar_songs_or_comparison_points: grabList(content, "Similar Songs"),
    questions,
    podcast_discussion_prompts: grabList(content, "Discussion Prompts"),
  };
}

// ── YouTube Angle ─────────────────────────────────────────────────────────────

export function extractYoutubeAngleFromText(rawText: string): YoutubeAngle | null {
  const content = extractSectionContent(rawText, SECTION_HEADINGS.youtubeAngle);
  if (!content) return null;

  const g  = (f: string): string   => grabField(content, f);
  const gl = (f: string): string[] => grabList(content, f);

  const title = g("Best YouTube Title") || g("YouTube Title") || g("Title") ||
    content.split("\n").find((l) => l.trim().length > 10)?.trim() || "";
  if (!title) return null;

  return {
    best_youtube_title:             title,
    alternate_titles:               gl("Alternate Titles"),
    hook_opening_line:              g("Hook") || g("Opening Line"),
    main_thesis:                    g("Main Thesis") || g("Thesis"),
    three_strongest_talking_points: gl("Strongest Talking Points")
      .map((t) => ({ kind: "Theme / Meaning" as const, text: t })),
    best_quote_to_open_with:        g("Quote to Open") || g("Opening Quote"),
    best_quote_to_end_with:         g("Quote to End") || g("Closing Quote"),
    suggested_thumbnail_text:       gl("Thumbnail Text") || gl("Thumbnail"),
  };
}

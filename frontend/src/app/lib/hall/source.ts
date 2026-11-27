import { indexedLyricLines } from "../poetic-piction/anchors";
import { buildPoeticPictionSource, excerptSupport, type ExcerptSupport, type PoeticPictionSource } from "../poetic-piction/buildPoeticPictionSource";
import { INDUCTION_MINIMUM, RECOGNITION_SCORE } from "./chambers";

/* Read-only helpers over the authoritative song analysis (song-soliloquy/v1.1). Nothing here writes to a song. */

const str = (v: unknown) => (typeof v === "string" ? v : "");

export const analysisIdOf = (s: any): string => str(s?.id) || str(s?.canonicalSlug) || str(s?.uniqueId);
export const slugOf = (s: any): string => str(s?.metadata?.canonical_slug) || str(s?.canonicalSlug) || str(s?.slug) || str(s?.id);
export const artistOf = (s: any): string => str(s?.metadata?.artist) || str(s?.artist);
export const songTitleOf = (s: any): string => str(s?.metadata?.song) || str(s?.title);
export const scoreOf = (s: any): number | null => (typeof s?.hottest_bar?.score === "number" ? s.hottest_bar.score : null);

/** Stable id: one hottest-bar exhibit per analysis — reimporting the same song never duplicates it. */
export const exhibitIdFor = (s: any) => `hob-${slugOf(s)}`;

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** Changes when the hottest bar or the lyric source changes. */
export function sourceRevision(s: any): string {
  return hash(JSON.stringify(s?.hottest_bar ?? null) + "|" + (str(s?.lyricsHash) || JSON.stringify(s?.lyrics ?? null)));
}

/**
 * Locate the hottest bar in the source lyrics. Multi-line excerpts (newline or
 * " / " separated) must match consecutive lines in order. Comparison only —
 * source wording is never altered.
 */
export function locateExcerpt(s: any, excerpt: string): { verified: boolean; lineIndices: number[]; lines: string[] } {
  const lines = indexedLyricLines(s).map((l) => l.line);
  const parts = excerpt.split(/\r?\n| \/ /).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { verified: false, lineIndices: [], lines: [] };
  for (let i = 0; i + parts.length <= lines.length; i++) {
    if (parts.every((p, k) => lines[i + k].includes(p))) {
      const idx = parts.map((_, k) => i + k);
      return { verified: true, lineIndices: idx, lines: idx.map((n) => lines[n]) };
    }
  }
  return { verified: false, lineIndices: [], lines: [] };
}

export interface EligibilityCheck {
  id: "score" | "complete" | "lyrics" | "excerpt" | "analysis";
  label: string;
  ok: boolean;
  detail: string;
}

/** Validation shown in the Curator's Ledger. Incomplete records cannot be inducted. */
export function eligibilityChecks(s: any): EligibilityCheck[] {
  const score = scoreOf(s);
  const bar = str(s?.hottest_bar?.bar);
  const status = str(s?.export_status);
  const missing: string[] = Array.isArray(s?.missing_required_fields) ? s.missing_required_fields : [];
  const lyricCount = indexedLyricLines(s).filter((l) => l.line.trim()).length;
  const located = bar ? locateExcerpt(s, bar) : { verified: false, lineIndices: [] as number[] };
  const hb = s?.hottest_bar ?? {};
  const analysed = [hb.why_it_wins, hb.surface_meaning, hb.hidden_meaning, hb.technical_craft].some((v) => str(v).trim());
  const scoreDetail =
    score === null
      ? "No hottest-bar score in the analysis."
      : score >= INDUCTION_MINIMUM
        ? `${score} meets the induction minimum (${INDUCTION_MINIMUM}).`
        : score >= RECOGNITION_SCORE
          ? `${score}: Threshold recognition only.`
          : `${score} is below the recognition score.`;
  const incomplete = status === "incomplete" || status === "partial";
  return [
    { id: "score", label: "Score", ok: score !== null && score >= RECOGNITION_SCORE, detail: scoreDetail },
    {
      id: "complete",
      label: "Analysis complete",
      ok: !incomplete && missing.length === 0,
      detail: incomplete ? `export_status is "${status}".` : missing.length ? `Missing: ${missing.join(", ")}.` : status ? `export_status is "${status}".` : "No incompleteness flags.",
    },
    { id: "lyrics", label: "Source lyrics", ok: lyricCount > 0, detail: lyricCount ? `${lyricCount} lyric lines.` : "No lyric lines." },
    {
      id: "excerpt",
      label: "Excerpt verified",
      ok: located.verified,
      detail: located.verified
        ? `Matches source line${located.lineIndices.length > 1 ? "s" : ""} ${located.lineIndices.map((n) => n + 1).join(", ")}.`
        : "The hottest bar was not found verbatim in the source lyrics.",
    },
    { id: "analysis", label: "Analytical evidence", ok: analysed, detail: analysed ? "Hottest-bar analysis present." : "No hottest-bar explanation in the analysis." },
  ];
}

export const canInductFromChecks = (checks: EligibilityCheck[]) => checks.every((c) => c.ok);

export type HallClass = "metaphor" | "entendre" | "technical" | "philosophical" | "storytelling" | "emotional" | "cultural";

export const CLASS_LABEL: Record<HallClass, string> = {
  metaphor: "Metaphor",
  entendre: "Entendre",
  technical: "Technical craftsmanship",
  philosophical: "Philosophical wisdom",
  storytelling: "Storytelling",
  emotional: "Emotional impact",
  cultural: "Cultural references",
};

export interface ExhibitSource {
  source: PoeticPictionSource;
  support: ExcerptSupport;
  located: ReturnType<typeof locateExcerpt>;
  /** Lyrical classifications (bar_type / key_bar classification values) covering the excerpt. */
  barTypes: string[];
  classes: HallClass[];
}

/** Supported analysis for an excerpt — only what the source analysis already says. */
export function exhibitSource(s: any, excerpt: string): ExhibitSource {
  const source = buildPoeticPictionSource(s);
  const located = locateExcerpt(s, excerpt);
  const support = excerptSupport(source, located.lines);
  const barTypes = [...new Set([...support.bars.flatMap((b) => b.barType), ...support.keyBars.flatMap((k) => k.classification)])];
  const words = [
    ...support.bars.flatMap((b) => [...b.tags, ...b.barType]),
    ...support.keyBars.flatMap((k) => k.classification),
    ...support.figurative.map((f) => f.type),
  ]
    .join(" | ")
    .toLowerCase();
  const classes = new Set<HallClass>();
  if (support.figurative.some((f) => /metaphor|simile|imagery|personification|symbol/i.test(f.type)) || /metaphor|simile/.test(words)) classes.add("metaphor");
  if (support.entendres.length || /entendre/.test(words)) classes.add("entendre");
  if (/technical|rhyme|multisyllab|internal|wordplay|flow|alliteration|assonance|consonance/.test(words)) classes.add("technical");
  if (/philosophical|street wisdom|wisdom/.test(words)) classes.add("philosophical");
  if (/narrative|story|confession/.test(words)) classes.add("storytelling");
  if (/emotional/.test(words)) classes.add("emotional");
  if (/reference/.test(words) || support.referenceStrings.length) classes.add("cultural");
  return { source, support, located, barTypes, classes: [...classes] };
}

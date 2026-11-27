/**
 * completeBreakdownWithLyrics
 *
 * Preserve-first merge: takes an existing song (bar_analysis, key_bars, hottest_bar,
 * etc.) and user-supplied lyrics, merges the lyrics in, validates quote anchors,
 * attempts single-candidate repairs, and returns a CompletionResult.
 *
 * NOTHING in the existing analysis is regenerated or overwritten except:
 *   - the quoted `bar` / `phrase` / `line` fields when an unambiguous repair is found.
 *
 * Rules from the figma-engine-patch spec:
 *   §9-10  Preserve-first merge
 *   §12-14 Validate bar, key_bar, hottest_bar anchors
 *   §17-18 Auto-repair only when unambiguous; flag AMBIGUOUS_ANCHOR_REPAIR otherwise
 *   §22-23 Recalculate missing_required_fields + export_status
 */
import type { StoredSong } from "../songTypes";
import type { LyricSection } from "../../data/types";

// ── Warning types (§24) ───────────────────────────────────────────────────────

export type CompletionWarningCode =
  | "BAR_NOT_ANCHORED"
  | "KEY_BAR_NOT_ANCHORED"
  | "HOTTEST_BAR_NOT_ANCHORED"
  | "FIGURATIVE_LINE_NOT_ANCHORED"
  | "FIGURATIVE_PHRASE_NOT_ANCHORED"
  | "ENTENDRE_LINE_NOT_ANCHORED"
  | "ENTENDRE_PHRASE_NOT_ANCHORED"
  | "AMBIGUOUS_ANCHOR_REPAIR"
  | "MISSING_REQUIRED_FIELD";

export interface CompletionWarning {
  code: CompletionWarningCode;
  message: string;
  path?: string;
}

// ── Result type (§25) ─────────────────────────────────────────────────────────

export interface CompletionResult {
  song: StoredSong;
  warnings: CompletionWarning[];
  repairedAnchors: number;
  preservedBarAnalysisCount: number;
  completedFields: string[];
  lyricsLineCount: number;
}

// ── Internal helpers ──────────────────────────────────────────────────────────

interface FlatLine { text: string; section: string }

function flatLines(song: StoredSong): FlatLine[] {
  return (song.lyrics ?? []).flatMap((sec) =>
    sec.lines.map((l) => ({ text: l.text, section: sec.section }))
  );
}

/** Normalize for fuzzy comparison: lowercase, collapse punctuation to spaces. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[''""]/g, "'")
    .replace(/[^a-z0-9 ']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True if the quote appears verbatim (case-insensitive) in any single line
 *  OR as a contiguous run across adjacent joined lines. */
function exactHit(quote: string, lines: FlatLine[]): boolean {
  const q = quote.toLowerCase().trim();
  if (!q) return true; // empty quotes are vacuously valid
  for (const { text } of lines) {
    if (text.toLowerCase().includes(q)) return true;
  }
  // Multi-line span — join adjacent pairs
  for (let i = 0; i < lines.length - 1; i++) {
    const span = `${lines[i].text} ${lines[i + 1].text}`.toLowerCase();
    if (span.includes(q)) return true;
  }
  return false;
}

type RepairResult =
  | { kind: "none" }
  | { kind: "ambiguous"; candidate: string }
  | { kind: "repaired"; text: string; section: string };

/**
 * Try to find a repair for a quote that doesn't exactly match.
 * Returns at most one unambiguous candidate.
 */
function tryRepair(quote: string, lines: FlatLine[]): RepairResult {
  const nq = norm(quote);

  // Level 1 — normalized substring containment
  const lvl1 = lines.filter(({ text }) => norm(text).includes(nq));
  if (lvl1.length === 1) return { kind: "repaired", text: lvl1[0].text, section: lvl1[0].section };
  if (lvl1.length > 1)   return { kind: "ambiguous", candidate: lvl1[0].text };

  // Level 2 — word-overlap scoring (ignore stop words shorter than 3 chars)
  const qWords = nq.split(" ").filter((w) => w.length > 2);
  if (qWords.length === 0) return { kind: "none" };

  const scored = lines
    .map(({ text, section }) => {
      const lw = new Set(norm(text).split(" "));
      const hits = qWords.filter((w) => lw.has(w)).length;
      return { text, section, score: hits / qWords.length };
    })
    .filter((r) => r.score >= 0.55)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return { kind: "none" };
  if (scored.length === 1) return { kind: "repaired", text: scored[0].text, section: scored[0].section };
  if (scored[0].score > scored[1].score + 0.15)
    return { kind: "repaired", text: scored[0].text, section: scored[0].section };
  return { kind: "ambiguous", candidate: scored[0].text };
}

// ── Required-field evaluator (§22-23) ────────────────────────────────────────

const REQUIRED_FIELDS = [
  "lyrics",
  "bar_analysis",
  "key_bars",
  "hottest_bar",
  "notebook_pack",
  "youtube_ready_angle",
] as const;

function calcMissingFields(s: StoredSong): string[] {
  const missing: string[] = [];
  const a = s as any;
  if (!(s.lyrics?.flatMap((x) => x.lines)?.length > 0))    missing.push("lyrics");
  if (!(s.bar_analysis?.length > 0))                        missing.push("bar_analysis");
  if (!(s.key_bars?.length > 0))                            missing.push("key_bars");
  if (!s.hottest_bar?.bar)                                   missing.push("hottest_bar");
  if (!a.notebook_pack && !a.notebooklm_source_pack)         missing.push("notebook_pack");
  if (!a.youtube_ready_angle?.best_youtube_title)            missing.push("youtube_ready_angle");
  return missing;
}

// ── Main export ───────────────────────────────────────────────────────────────

export function completeBreakdownWithLyrics(
  existingSong: StoredSong,
  parsedLyrics: LyricSection[],
): CompletionResult {
  // §9-10 — Preserve-first clone
  const song = structuredClone(existingSong) as StoredSong;
  const warnings: CompletionWarning[] = [];
  let repairedAnchors = 0;
  const completedFields: string[] = [];

  // ── 1. Merge lyrics ───────────────────────────────────────────────────────
  song.lyrics = parsedLyrics;
  completedFields.push("lyrics");
  const lyricsLineCount = parsedLyrics.flatMap((s) => s.lines).length;

  // Remove "lyrics" from missing_required_fields
  const mrf = ((song as any).missing_required_fields ?? []) as string[];
  (song as any).missing_required_fields = mrf.filter(
    (f) => !f.toLowerCase().includes("lyric")
  );

  const lines = flatLines(song);

  // ── 2. Validate bar_analysis quotes (§12) ────────────────────────────────
  const preservedBarAnalysisCount = song.bar_analysis?.length ?? 0;
  for (let i = 0; i < (song.bar_analysis ?? []).length; i++) {
    const entry = song.bar_analysis[i];
    if (!entry.bar) continue;
    if (exactHit(entry.bar, lines)) continue; // already valid

    const repair = tryRepair(entry.bar, lines);
    if (repair.kind === "repaired") {
      entry.bar = repair.text;
      repairedAnchors++;
    } else if (repair.kind === "ambiguous") {
      warnings.push({
        code: "AMBIGUOUS_ANCHOR_REPAIR",
        message: `Bar "${entry.bar.slice(0, 60)}…" matched multiple lyric lines. Original quote preserved for review.`,
        path: `bar_analysis[${i}].bar`,
      });
    } else {
      warnings.push({
        code: "BAR_NOT_ANCHORED",
        message: `Bar "${entry.bar.slice(0, 70)}…" could not be found in the supplied lyrics. Analysis preserved; quoted bar may need manual correction.`,
        path: `bar_analysis[${i}].bar`,
      });
    }
  }

  // ── 3. Validate key_bars (§13) ───────────────────────────────────────────
  for (let i = 0; i < (song.key_bars ?? []).length; i++) {
    const kb = song.key_bars[i];
    if (!kb.bar) continue;
    if (exactHit(kb.bar, lines)) continue;

    const repair = tryRepair(kb.bar, lines);
    if (repair.kind === "repaired") {
      kb.bar = repair.text;
      repairedAnchors++;
    } else if (repair.kind === "ambiguous") {
      warnings.push({
        code: "AMBIGUOUS_ANCHOR_REPAIR",
        message: `Key bar "${kb.bar.slice(0, 60)}…" matched multiple lyric lines. Original preserved.`,
        path: `key_bars[${i}].bar`,
      });
    } else {
      warnings.push({
        code: "KEY_BAR_NOT_ANCHORED",
        message: `Key bar "${kb.bar.slice(0, 70)}…" could not be anchored. Analysis preserved.`,
        path: `key_bars[${i}].bar`,
      });
    }
  }

  // ── 4. Validate hottest_bar (§14) ────────────────────────────────────────
  if (song.hottest_bar?.bar) {
    const hb = song.hottest_bar.bar;
    if (!exactHit(hb, lines)) {
      const repair = tryRepair(hb, lines);
      if (repair.kind === "repaired") {
        song.hottest_bar = { ...song.hottest_bar, bar: repair.text };
        repairedAnchors++;
      } else if (repair.kind === "ambiguous") {
        warnings.push({
          code: "AMBIGUOUS_ANCHOR_REPAIR",
          message: `Hottest bar "${hb.slice(0, 60)}…" matched multiple lyric lines. Original preserved.`,
          path: "hottest_bar.bar",
        });
      } else {
        warnings.push({
          code: "HOTTEST_BAR_NOT_ANCHORED",
          message: `Hottest bar "${hb.slice(0, 70)}…" could not be anchored. All analysis preserved.`,
          path: "hottest_bar.bar",
        });
      }
    }
  }

  // ── 5. Recalculate export status (§22-23) ────────────────────────────────
  const newMissing = calcMissingFields(song);
  (song as any).missing_required_fields = newMissing;
  (song as any).export_status = newMissing.length === 0 ? "complete" : "incomplete";

  for (const f of newMissing) {
    warnings.push({
      code: "MISSING_REQUIRED_FIELD",
      message: `Field "${f}" is still missing after lyrics were added.`,
      path: f,
    });
  }

  song.updatedAt = new Date().toISOString();

  return {
    song,
    warnings,
    repairedAnchors,
    preservedBarAnalysisCount,
    completedFields,
    lyricsLineCount,
  };
}

import type { LyricSection } from "../../data/types";

// ── Working lyrics array ──────────────────────────────────────────────────────

export interface WorkingLyricLine {
  lineNumber: number;  // 1-based within section
  text: string;
}

export interface WorkingLyricSection {
  section: string;
  lines: WorkingLyricLine[];
}

// ── Anchor entry ──────────────────────────────────────────────────────────────
// Represents one figurative_language / bar_analysis / key_bar / etc. entry
// that needs its line/phrase text resolved.

export type AnchorKind = "bar_analysis" | "key_bar" | "hottest_bar" | "figurative" | "entendre";
export type AnchorStatus = "auto_resolved" | "needs_phrase" | "phrase_confirmed" | "unresolved";

export interface AnchorEntry {
  id: string;
  kind: AnchorKind;
  /** Human label shown in the UI, e.g. "b3" or "kb2" */
  label: string;
  /** The position reference as it appeared in the source, e.g. "Verse 1, line 3" */
  positionRef: string;
  /** The meaning/breakdown text used as a guide for phrase selection */
  meaningGuide: string;
  /** Resolved full line text (or span) from the working lyrics */
  resolvedLineText: string;
  /** The exact highlighted phrase within resolvedLineText */
  confirmedPhrase: string;
  status: AnchorStatus;
  /** Error message when unresolved */
  error?: string;
}

// ── Dialog draft state ────────────────────────────────────────────────────────

export type DialogStep = 1 | 2 | 3 | 4 | 5 | 6;

export interface LyricsCompletionDraft {
  songId: string;
  step: DialogStep;
  pastedText: string;
  workingSections: WorkingLyricSection[];
  anchors: AnchorEntry[];
  savedAt?: string;
  savedBy?: string;
}

// ── Position reference parsing ────────────────────────────────────────────────

export interface ParsedPositionRef {
  section: string;
  lineStart: number;   // 1-based
  lineEnd: number;     // 1-based, same as lineStart for single line
}

/** Returns null if the string doesn't match the expected pattern. */
export function parsePositionRef(ref: string): ParsedPositionRef | null {
  const single = ref.match(/^(.+?),\s*line\s+(\d+)$/i);
  if (single) {
    const n = parseInt(single[2], 10);
    return { section: single[1].trim(), lineStart: n, lineEnd: n };
  }
  const range = ref.match(/^(.+?),\s*lines?\s+(\d+)[–\-](\d+)$/i);
  if (range) {
    return {
      section: range[1].trim(),
      lineStart: parseInt(range[2], 10),
      lineEnd:   parseInt(range[3], 10),
    };
  }
  return null;
}

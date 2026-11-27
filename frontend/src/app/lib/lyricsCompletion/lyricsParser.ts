import type { WorkingLyricSection, WorkingLyricLine, AnchorEntry, AnchorStatus } from "./lyricsCompletionTypes";
import { parsePositionRef } from "./lyricsCompletionTypes";
import type { SongAnalysis } from "../../data/types";

// ── Step 2: Parse pasted text ─────────────────────────────────────────────────

/**
 * Split pasted lyrics by [Section] bracket labels, number lines within each
 * section starting at 1.  If no label exists, defaults to "Verse".
 */
export function parsePastedLyrics(text: string): WorkingLyricSection[] {
  const sections: WorkingLyricSection[] = [];
  let currentSection = "Verse";
  let lineBuf: string[] = [];

  const flush = () => {
    const lines: WorkingLyricLine[] = lineBuf.map((t, i) => ({ lineNumber: i + 1, text: t }));
    if (lines.length > 0) sections.push({ section: currentSection, lines });
    lineBuf = [];
  };

  for (const raw of text.split("\n")) {
    const bracket = raw.match(/^\[([^\]]+)\]/);
    if (bracket) {
      flush();
      currentSection = bracket[1].trim();
    } else {
      const trimmed = raw.trim();
      if (trimmed) lineBuf.push(trimmed);
    }
  }
  flush();
  return sections;
}

// ── Step 3: Auto-resolve position anchors ─────────────────────────────────────

/** Look up a section (case-insensitive). */
function findSection(sections: WorkingLyricSection[], name: string) {
  return sections.find((s) => s.section.toLowerCase() === name.toLowerCase());
}

export function resolveAnchorText(
  positionRef: string,
  sections: WorkingLyricSection[]
): { text: string; status: "auto_resolved" | "unresolved"; error?: string } {
  const parsed = parsePositionRef(positionRef);
  if (!parsed) return { text: "", status: "unresolved", error: `Cannot parse "${positionRef}"` };

  const sec = findSection(sections, parsed.section);
  if (!sec) return { text: "", status: "unresolved", error: `Section "${parsed.section}" not found` };

  const start = parsed.lineStart - 1;
  const end   = parsed.lineEnd   - 1;

  if (start < 0 || start >= sec.lines.length) {
    return { text: "", status: "unresolved", error: `Line ${parsed.lineStart} out of range (section has ${sec.lines.length} line(s))` };
  }
  if (end >= sec.lines.length) {
    return { text: "", status: "unresolved", error: `Line ${parsed.lineEnd} out of range (section has ${sec.lines.length} line(s))` };
  }

  const text = sec.lines.slice(start, end + 1).map((l) => l.text).join("\n");
  return { text, status: "auto_resolved" };
}

// ── Build initial anchor list from song data ──────────────────────────────────

function looksLikePositionRef(s: string): boolean {
  return !!parsePositionRef(s);
}

export function buildAnchorList(song: SongAnalysis): AnchorEntry[] {
  const anchors: AnchorEntry[] = [];
  let seq = 0;
  const id = () => `anchor-${++seq}`;

  // bar_analysis
  for (const b of song.bar_analysis ?? []) {
    if (b.bar && looksLikePositionRef(b.bar)) {
      anchors.push({
        id: id(), kind: "bar_analysis", label: b.id ?? `bar-${seq}`,
        positionRef: b.bar, meaningGuide: b.breakdown ?? "",
        resolvedLineText: "", confirmedPhrase: "", status: "unresolved",
      });
    }
  }
  // key_bars
  for (const k of song.key_bars ?? []) {
    if (k.bar && looksLikePositionRef(k.bar)) {
      anchors.push({
        id: id(), kind: "key_bar", label: k.id ?? `kb-${seq}`,
        positionRef: k.bar, meaningGuide: k.why_important ?? "",
        resolvedLineText: "", confirmedPhrase: "", status: "unresolved",
      });
    }
  }
  // hottest_bar
  const hb = song.hottest_bar;
  if (hb?.bar && looksLikePositionRef(hb.bar)) {
    anchors.push({
      id: id(), kind: "hottest_bar", label: "hottest",
      positionRef: hb.bar, meaningGuide: hb.why_it_wins ?? "",
      resolvedLineText: "", confirmedPhrase: "", status: "unresolved",
    });
  }
  // figurative devices
  const el = (song as any).entertainment_layers;
  for (const fd of el?.figurative_devices ?? []) {
    if (fd.phrase && looksLikePositionRef(fd.phrase)) {
      anchors.push({
        id: id(), kind: "figurative", label: fd.id ?? `fd-${seq}`,
        positionRef: fd.phrase, meaningGuide: fd.short_explanation ?? "",
        resolvedLineText: "", confirmedPhrase: "", status: "unresolved",
      });
    }
  }
  // context cards
  for (const cc of el?.context_cards ?? []) {
    if (cc.related_bar_id && looksLikePositionRef(cc.related_bar_id)) {
      anchors.push({
        id: id(), kind: "entendre", label: cc.card_id ?? `cc-${seq}`,
        positionRef: cc.related_bar_id, meaningGuide: cc.summary ?? "",
        resolvedLineText: "", confirmedPhrase: "", status: "unresolved",
      });
    }
  }
  return anchors;
}

/** Run auto-resolve across all anchors and update their status. */
export function autoResolveAnchors(
  anchors: AnchorEntry[],
  sections: WorkingLyricSection[]
): AnchorEntry[] {
  return anchors.map((a) => {
    const { text, status, error } = resolveAnchorText(a.positionRef, sections);
    const needsPhrase = a.kind === "figurative" || a.kind === "entendre";
    const newStatus: AnchorStatus =
      status === "auto_resolved"
        ? (needsPhrase ? "needs_phrase" : "auto_resolved")
        : "unresolved";
    return { ...a, resolvedLineText: text, confirmedPhrase: "", status: newStatus, error };
  });
}

// ── Step 5: Validate ──────────────────────────────────────────────────────────

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateCompletion(
  anchors: AnchorEntry[],
  sections: WorkingLyricSection[]
): ValidationResult {
  const errors: string[] = [];
  const allLines = sections.flatMap((s) => s.lines.map((l) => l.text));

  for (const a of anchors) {
    // Every anchor must be fully resolved
    if (a.status === "unresolved") errors.push(`Anchor ${a.label} (${a.positionRef}): unresolved`);
    if (a.status === "needs_phrase") errors.push(`Anchor ${a.label}: phrase not selected`);

    // resolvedLineText must appear verbatim in working lyrics
    if (a.resolvedLineText) {
      const found = allLines.some((l) => l.includes(a.resolvedLineText.split("\n")[0]));
      if (!found) errors.push(`Anchor ${a.label}: resolved text not found in lyrics`);
    }

    // confirmedPhrase must appear verbatim inside resolvedLineText
    if (a.confirmedPhrase && a.resolvedLineText) {
      if (!a.resolvedLineText.includes(a.confirmedPhrase)) {
        errors.push(`Anchor ${a.label}: phrase "${a.confirmedPhrase}" not verbatim in line`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

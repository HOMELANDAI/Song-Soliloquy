import type { PresentationCue } from "./types";

export type MarkKind = "plain" | "current" | "visited" | "paired";
export interface LineSegment {
  text: string;
  kind: MarkKind;
  cueId?: string;
}

/**
 * Split one lyric line occurrence into segments for cue `idx`: the current cue,
 * the paired earlier cue (if any), and previously visited cues. Text is never
 * altered — segments always rejoin to the exact source line.
 * Hierarchy: current > paired > visited > plain.
 */
export function lineSegments(text: string, lineIndex: number, cues: PresentationCue[], idx: number): LineSegment[] {
  const current = cues[idx];
  const pairedId = current?.pair ? cues[current.pair.otherCue]?.id : undefined;
  const marks = cues
    .slice(0, idx + 1)
    .filter((c) => c.lineIndex === lineIndex)
    .sort((a, b) => a.start - b.start);

  const out: LineSegment[] = [];
  let cursor = 0;
  for (const cue of marks) {
    if (cue.start < cursor) continue;
    if (cue.start > cursor) out.push({ text: text.slice(cursor, cue.start), kind: "plain" });
    const kind: MarkKind = cue.id === current.id ? "current" : cue.id === pairedId ? "paired" : "visited";
    out.push({ text: text.slice(cue.start, cue.end), kind, cueId: cue.id });
    cursor = cue.end;
  }
  if (cursor < text.length || out.length === 0) out.push({ text: text.slice(cursor), kind: "plain" });
  return out;
}

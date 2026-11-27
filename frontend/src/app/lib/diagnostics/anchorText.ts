// Anchor helpers for rendering server-validated diagnostics against the locked
// source. Offsets are Unicode code points (spec §11.2), so slicing goes through
// Array.from rather than UTF-16 string indices. Source text is rendered as text,
// never as markup.
import type { Anchor, LockedSource } from "./types";

export interface LineInfo {
  line_id: string;
  text: string;
  section_id: string;
  label: string;
  order: number;
}

export function indexLines(source: LockedSource): Map<string, LineInfo> {
  const map = new Map<string, LineInfo>();
  let order = 0;
  for (const s of source.sections) {
    for (const l of s.lines) map.set(l.line_id, { ...l, section_id: s.section_id, label: s.label, order: order++ });
  }
  return map;
}

/** Code-point range for an anchor: server-resolved offsets, else a unique occurrence. */
export function anchorRange(anchor: Anchor, lineText: string): [number, number] | null {
  const cps = Array.from(lineText);
  const len = Array.from(anchor.phrase).length;
  if (typeof anchor.start === "number" && typeof anchor.end === "number") {
    return cps.slice(anchor.start, anchor.end).join("") === anchor.phrase ? [anchor.start, anchor.end] : null;
  }
  const hits: number[] = [];
  for (let i = 0; i + len <= cps.length; i++) if (cps.slice(i, i + len).join("") === anchor.phrase) hits.push(i);
  return hits.length === 1 ? [hits[0], hits[0] + len] : null;
}

/** "V1.L02" or "V1.L02–L04" for a unit's anchors. */
export function anchorLabel(anchors: Anchor[]): string {
  if (!anchors.length) return "";
  const first = anchors[0].line_id;
  const last = anchors[anchors.length - 1].line_id;
  if (first === last) return first;
  const [fs] = first.split(".");
  const [ls, ll] = last.split(".");
  return fs === ls ? `${first}–${ll}` : `${first}–${ls}.${ll}`;
}

export interface Mark<T> {
  start: number;
  end: number;
  data: T;
}

/** Split a line at every mark boundary; each segment lists the marks covering it. */
export function segmentLine<T>(text: string, marks: Mark<T>[]): { text: string; marks: Mark<T>[] }[] {
  const cps = Array.from(text);
  const cuts = new Set<number>([0, cps.length]);
  for (const m of marks) {
    cuts.add(Math.max(0, Math.min(cps.length, m.start)));
    cuts.add(Math.max(0, Math.min(cps.length, m.end)));
  }
  const points = [...cuts].sort((x, y) => x - y);
  const out: { text: string; marks: Mark<T>[] }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    if (a === b) continue;
    out.push({ text: cps.slice(a, b).join(""), marks: marks.filter((m) => m.start <= a && m.end >= b) });
  }
  return out;
}

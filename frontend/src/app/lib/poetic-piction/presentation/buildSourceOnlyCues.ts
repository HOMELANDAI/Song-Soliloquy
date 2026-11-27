import { indexedLyricLines } from "../anchors";
import type { PresentationCue, PresentationLine } from "./types";

/** Longest literal word group per cue; longer lines split into balanced groups. */
export const MAX_WORDS_PER_CUE = 7;

/**
 * Exact-source fallback plan for an approved Library song with no art map.
 * Every canonical line is kept verbatim in section/source order; cues are
 * sequential literal word groups (exact UTF-16 offsets, no overlaps) carrying
 * no zone, label, note, or pair — so no meaning or image link is invented.
 */
export function buildSourceOnlyCues(song: unknown): { lines: PresentationLine[]; cues: PresentationCue[] } {
  const lines: PresentationLine[] = [];
  const cues: PresentationCue[] = [];
  const sections: unknown[] = [];
  const perSection = new Map<unknown, number>();

  for (const row of indexedLyricLines(song)) {
    if (!sections.includes(row.sectionRef)) sections.push(row.sectionRef);
    const sectionIndex = sections.indexOf(row.sectionRef);
    const lineInSection = perSection.get(row.sectionRef) ?? 0;
    perSection.set(row.sectionRef, lineInSection + 1);
    const lineIndex = lines.length;
    const id = `s${sectionIndex}-l${lineInSection}`;
    lines.push({ id, text: row.line, section: row.section, sectionIndex });

    const words = [...row.line.matchAll(/\S+/g)].map((m) => ({ start: m.index!, end: m.index! + m[0].length }));
    if (!words.length) continue;
    const groups = Math.ceil(words.length / MAX_WORDS_PER_CUE);
    const size = Math.ceil(words.length / groups);
    for (let g = 0; g < words.length; g += size) {
      const chunk = words.slice(g, g + size);
      const start = chunk[0].start;
      const end = chunk[chunk.length - 1].end;
      cues.push({
        id: `${id}-c${cues.filter((c) => c.lineIndex === lineIndex).length}`,
        lineId: id,
        lineIndex,
        phrase: row.line.slice(start, end),
        start,
        end,
        zone: "",
        label: "",
        note: "",
      });
    }
  }
  return { lines, cues };
}

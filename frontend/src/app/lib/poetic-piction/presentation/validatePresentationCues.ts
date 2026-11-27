import type { PresentationRecord } from "./types";

export interface PresentationValidation {
  valid: boolean;
  errors: string[];
}

/**
 * Exact-occurrence, zone, pair and ordering checks for a presentation record
 * (mirrors validation/validate_reference.py, plus ordering/overlap rules).
 * Records that fail are shown as previews, never played.
 */
export function validatePresentationCues(
  record: Pick<PresentationRecord, "lines" | "cues" | "zones"> & { mode?: PresentationRecord["mode"] },
): PresentationValidation {
  const errors: string[] = [];
  const { lines, cues, zones } = record;
  const sourceOnly = record.mode === "source-only";

  const lineIds = new Set<string>();
  lines.forEach((line, i) => {
    if (lineIds.has(line.id)) errors.push(`line ${i}: duplicate line occurrence id ${line.id}`);
    lineIds.add(line.id);
  });

  const cueIds = new Set<string>();
  let previous: { line: number; end: number } | null = null;
  cues.forEach((cue, n) => {
    const id = cue.id || `#${n}`;
    if (cueIds.has(id)) errors.push(`duplicate cue id ${id}`);
    cueIds.add(id);

    const line = Number.isInteger(cue.lineIndex) ? lines[cue.lineIndex] : undefined;
    if (!line) {
      errors.push(`${id}: invalid lineIndex`);
      return;
    }
    if (line.id !== cue.lineId) errors.push(`${id}: line occurrence id mismatch`);
    const { start, end } = cue;
    if (!Number.isInteger(start) || !Number.isInteger(end) || !(0 <= start && start < end && end <= line.text.length)) {
      errors.push(`${id}: out-of-bounds phrase span`);
    } else if (line.text.slice(start, end) !== cue.phrase) {
      errors.push(`${id}: exact phrase mismatch`);
    } else {
      // Cues travel in source order and never overlap within a line.
      if (previous && (cue.lineIndex < previous.line || (cue.lineIndex === previous.line && start < previous.end))) {
        errors.push(`${id}: cue out of source order or overlapping the previous cue`);
      }
      previous = { line: cue.lineIndex, end };
    }
    if (sourceOnly) {
      // Source-only playback may not imply an image location, meaning, or relation.
      if (cue.zone || cue.label || cue.note || cue.pair) errors.push(`${id}: source-only cue carries an art zone, label, note or pair`);
      return;
    }
    if (!(cue.zone in zones)) errors.push(`${id}: unknown art zone ${cue.zone}`);
    if (cue.pair) {
      const other = cue.pair.otherCue;
      if (!Number.isInteger(other) || other < 0 || other >= n) errors.push(`${id}: paired cue must reference an earlier cue`);
      if (!cue.pair.name?.trim() || !cue.pair.expl?.trim()) errors.push(`${id}: paired cue needs a relationship type and explanation`);
    }
  });

  for (const [name, zone] of Object.entries(zones)) {
    if (!(zone.x >= 0 && zone.x <= 100 && zone.y >= 0 && zone.y <= 100)) errors.push(`${name}: art zone outside normalized 0-100 bounds`);
  }
  if (!cues.length) errors.push("no cues");

  return { valid: errors.length === 0, errors };
}

import { describe, expect, it } from "vitest";
import { anchorLabel, anchorRange, segmentLine } from "../diagnostics/anchorText";
import { engineSupportsDiagnostics } from "../diagnostics/diagnosticsEngine";

const a = (line_id: string, phrase: string, start: number | null = null, end: number | null = null) => ({ line_id, phrase, start, end });

describe("diagnostics anchor rendering", () => {
  it("uses server offsets in code points and falls back only to a unique occurrence", () => {
    const line = "🔥 fire on fire";
    expect(anchorRange(a("V1.L01", "fire", 10, 14), line)).toEqual([10, 14]);
    expect(anchorRange(a("V1.L01", "fire", 11, 15), line)).toBeNull();
    expect(anchorRange(a("V1.L01", "fire"), line)).toBeNull(); // ambiguous without offsets
    expect(anchorRange(a("V1.L01", "on"), line)).toEqual([7, 9]);
  });

  it("splits overlapping marks into segments without changing the text", () => {
    const line = "🔥 fire on fire";
    const segments = segmentLine(line, [
      { start: 2, end: 9, data: "x" },
      { start: 7, end: 14, data: "y" },
    ]);
    expect(segments.map((s) => s.text).join("")).toBe(line);
    expect(segments.map((s) => [s.text, s.marks.map((m) => m.data).join("")])).toEqual([
      ["🔥 ", ""],
      ["fire ", "x"],
      ["on", "xy"],
      [" fire", "y"],
    ]);
  });

  it("labels single and multi-line units by their stable IDs", () => {
    expect(anchorLabel([a("V1.L02", "x")])).toBe("V1.L02");
    expect(anchorLabel([a("V1.L02", "x"), a("V1.L03", "y")])).toBe("V1.L02–L03");
    expect(anchorLabel([a("V1.L08", "x"), a("HOOK.L01", "y")])).toBe("V1.L08–HOOK.L01");
  });

  it("detects whether the deployed engine advertises Analyze Lyrics", () => {
    expect(engineSupportsDiagnostics(["full", "status", "diagnostics", "diagnostics_status"])).toBe(true);
    expect(engineSupportsDiagnostics(["full", "complete", "validate", "status"])).toBe(false);
    expect(engineSupportsDiagnostics(undefined)).toBe(false);
  });
});

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MIDSOMMAR, POETIC_PICTION_ARTWORKS } from "../../data/poetic-piction/gallery";
import { validatePresentationCues } from "../poetic-piction/presentation/validatePresentationCues";
import { lineSegments } from "../poetic-piction/presentation/lineMarks";
import { formatClock, usePoeticPictionPlayback } from "../poetic-piction/presentation/usePoeticPictionPlayback";
import type { PresentationCue, PresentationRecord } from "../poetic-piction/presentation/types";

const sha = (rel: string) => createHash("sha256").update(readFileSync(resolve(__dirname, rel))).digest("hex");
const clone = (): PresentationRecord => JSON.parse(JSON.stringify(MIDSOMMAR));

describe("Poetic Piction reference fixture", () => {
  it("is byte-identical to the handoff manifest", () => {
    expect(sha("../../data/poetic-piction/midsommar.cue-map.json")).toBe("0d7a3cda3992b51639611611c94ba5e7fa661c3c482bb67de98567739c2106a2");
    expect(sha("../../../assets/poetic-piction/midsommar-art-reference.jpg")).toBe("627a361f3c1df48c3598985a12530b04d33003f47850c3672e5ad127edd7e356");
  });

  it("validates with 17 lines, 25 cues, 15 zones, 5 pairs", () => {
    expect(validatePresentationCues(MIDSOMMAR)).toEqual({ valid: true, errors: [] });
    expect(MIDSOMMAR.lines).toHaveLength(17);
    expect(MIDSOMMAR.cues).toHaveLength(25);
    expect(Object.keys(MIDSOMMAR.zones)).toHaveLength(15);
    expect(MIDSOMMAR.cues.filter((c) => c.pair).map((c) => [c.id, c.pair!.otherCue])).toEqual([
      ["C11", 9],
      ["C15", 12],
      ["C17", 15],
      ["C21", 19],
      ["C23", 6],
    ]);
  });

  it("keeps metadata from the approved record; other artwork stores no lyrics", () => {
    expect(MIDSOMMAR.metadata).toMatchObject({ artist: "Ransom & Nicholas Craven", song: "Midsommar", project: "Deleted Scenes" });
    expect(MIDSOMMAR.mode).toBe("mapped");
    for (const a of POETIC_PICTION_ARTWORKS) expect("lines" in a || "cues" in a).toBe(false);
  });
});

describe("validatePresentationCues", () => {
  it("rejects a phrase that no longer matches its exact span", () => {
    const r = clone();
    r.cues[3].phrase = r.cues[3].phrase.toUpperCase() + "x";
    expect(validatePresentationCues(r).errors.join()).toMatch(/C04: exact phrase mismatch/);
  });
  it("rejects line occurrence mismatches and out-of-bounds spans", () => {
    const r = clone();
    r.cues[0].lineId = "L02";
    r.cues[1].end = 999;
    const errors = validatePresentationCues(r).errors.join();
    expect(errors).toMatch(/line occurrence id mismatch/);
    expect(errors).toMatch(/out-of-bounds/);
  });
  it("rejects zones outside 0-100 and unknown zones", () => {
    const r = clone();
    r.zones.archive.x = 140;
    r.cues[0].zone = "nowhere";
    const errors = validatePresentationCues(r).errors.join();
    expect(errors).toMatch(/archive: art zone outside/);
    expect(errors).toMatch(/unknown art zone nowhere/);
  });
  it("rejects pairs that point forward or lack an explanation", () => {
    const r = clone();
    r.cues[20].pair!.otherCue = 22;
    r.cues[10].pair!.expl = " ";
    const errors = validatePresentationCues(r).errors.join();
    expect(errors).toMatch(/C21: paired cue must reference an earlier cue/);
    expect(errors).toMatch(/C11: paired cue needs/);
  });
  it("rejects duplicate ids and overlapping / out-of-order cues", () => {
    const r = clone();
    r.cues[2].id = r.cues[1].id;
    const swapped = clone();
    [swapped.cues[4], swapped.cues[5]] = [swapped.cues[5], swapped.cues[4]];
    expect(validatePresentationCues(r).errors.join()).toMatch(/duplicate cue id/);
    expect(validatePresentationCues(swapped).errors.join()).toMatch(/out of source order or overlapping/);
  });
});

describe("lineSegments", () => {
  const text = (i: number) => MIDSOMMAR.lines[i].text;

  it("acceptance: cue 21 selects 'inside a precinct' and marks its pair 'peace of mind'", () => {
    const cue = MIDSOMMAR.cues[20];
    expect(cue.phrase).toBe("inside a precinct");
    const current = lineSegments(text(cue.lineIndex), cue.lineIndex, MIDSOMMAR.cues, 20).find((s) => s.kind === "current");
    expect(current).toMatchObject({ text: "inside a precinct", cueId: "C21" });
    const paired = MIDSOMMAR.cues[cue.pair!.otherCue];
    const segs = lineSegments(text(paired.lineIndex), paired.lineIndex, MIDSOMMAR.cues, 20);
    expect(segs.find((s) => s.kind === "paired")).toMatchObject({ text: "peace of mind", cueId: "C20" });
  });

  it("never alters source text and leaves future cues unmarked", () => {
    MIDSOMMAR.lines.forEach((line, i) => {
      for (const idx of [0, 12, 24]) expect(lineSegments(line.text, i, MIDSOMMAR.cues, idx).map((s) => s.text).join("")).toBe(line.text);
    });
    expect(lineSegments(text(16), 16, MIDSOMMAR.cues, 0)).toEqual([{ text: text(16), kind: "plain" }]);
  });

  it("marks identical lines and repeated phrases per occurrence", () => {
    const lineText = "run it back, run it back";
    const cues: PresentationCue[] = [
      { id: "A", lineId: "X1", lineIndex: 0, phrase: "run it back", start: 13, end: 24, zone: "z", label: "", note: "" },
      { id: "B", lineId: "X2", lineIndex: 1, phrase: "run it back", start: 0, end: 11, zone: "z", label: "", note: "" },
    ];
    expect(lineSegments(lineText, 0, cues, 0)).toEqual([
      { text: "run it back, ", kind: "plain" },
      { text: "run it back", kind: "current", cueId: "A" },
    ]);
    // The identical second line is untouched until its own cue arrives.
    expect(lineSegments(lineText, 1, cues, 0)).toEqual([{ text: lineText, kind: "plain" }]);
    expect(lineSegments(lineText, 1, cues, 1)[0]).toEqual({ text: "run it back", kind: "current", cueId: "B" });
    expect(lineSegments(lineText, 0, cues, 1)[1].kind).toBe("visited");
  });
});

describe("usePoeticPictionPlayback", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("advances one cue per 2500ms / speed and holds the last cue", () => {
    const { result } = renderHook(() => usePoeticPictionPlayback(4, 2500));
    act(() => result.current.play());
    act(() => void vi.advanceTimersByTime(2499));
    expect(result.current.index).toBe(0);
    act(() => void vi.advanceTimersByTime(1));
    expect(result.current.index).toBe(1);
    act(() => result.current.setSpeed(2));
    act(() => void vi.advanceTimersByTime(1250));
    expect(result.current.index).toBe(2);
    act(() => void vi.advanceTimersByTime(1250));
    expect(result.current).toMatchObject({ index: 3, atEnd: true });
    act(() => void vi.advanceTimersByTime(10000));
    expect(result.current).toMatchObject({ index: 3, playing: false });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("seek pauses; replay restarts from the first cue; one timer at a time", () => {
    const { result } = renderHook(() => usePoeticPictionPlayback(25, 2500));
    act(() => result.current.play());
    act(() => result.current.seek(20));
    expect(result.current).toMatchObject({ index: 20, playing: false });
    expect(vi.getTimerCount()).toBe(0);
    act(() => result.current.seek(99));
    expect(result.current.index).toBe(24);
    act(() => result.current.replay());
    expect(result.current).toMatchObject({ index: 0, playing: true });
    act(() => result.current.setSpeed(1.5));
    act(() => result.current.setSpeed(0.65));
    expect(vi.getTimerCount()).toBe(1);
  });

  it("formats the transport clock", () => {
    expect(formatClock((20 * 2500) / 1000)).toBe("00:50");
    expect(formatClock(Math.round(25 * 2.5))).toBe("01:03");
  });
});

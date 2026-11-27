import { describe, expect, it } from "vitest";
import { chamberFor, CHAMBERS, RUBRIC } from "../hall/chambers";
import {
  acceptSourceUpdate, addIndependentReview, decisionBlockers, hallStats, isSourceChanged, openRecord,
  readRegistry, saveRecord, setApprovedScore, setInductionDate, setRationale, transition,
} from "../hall/registry";
import { eligibilityChecks, exhibitIdFor, exhibitSource, locateExcerpt } from "../hall/source";
import type { HallRecord } from "../hall/types";

// Synthetic analyses only.
const song = (score: number, extra: Record<string, unknown> = {}) => ({
  id: `test-${score}`, canonicalSlug: `artist-song-${score}`, title: `Song ${score}`, artist: "Test Artist",
  metadata: { artist: "Test Artist", song: `Song ${score}`, project: "Proj", release_date: "2020-01-01" },
  lyrics: [{ section: "Verse", lines: [{ id: "a", text: "Opening line here" }, { id: "b", text: "The first half of the bar" }, { id: "c", text: "and the second half lands" }] }],
  hottest_bar: { bar: "The first half of the bar\nand the second half lands", score, why_it_wins: "Because.", surface_meaning: "s", hidden_meaning: "h", technical_craft: "t" },
  figurative_language: [{ type: "Metaphor", phrase: "second half lands", line: "and the second half lands", meaning: "m" }],
  bar_analysis: [{ id: "b1", bar: "The first half of the bar", tags: ["wordplay"], bar_type: ["Philosophical"], references: [] }],
  ...extra,
});
const open = (s: any) => openRecord(s, "curator@test");
const ready = (r: HallRecord) => setInductionDate(setRationale(r, "Earned its place.", "c"), "2026-02-01", "c");

describe("source validation", () => {
  it("verifies multi-line excerpts against consecutive source lines without altering them", () => {
    const s = song(97);
    expect(locateExcerpt(s, s.hottest_bar.bar)).toMatchObject({ verified: true, lineIndices: [1, 2] });
    expect(locateExcerpt(s, "The first half of the bar / and the second half lands").verified).toBe(true);
    expect(locateExcerpt(s, "and the second half lands\nThe first half of the bar").verified).toBe(false);
    expect(locateExcerpt(s, "a bar that is not there").verified).toBe(false);
  });
  it("flags incomplete analyses and unverifiable excerpts", () => {
    const bad = eligibilityChecks(song(98, { export_status: "incomplete" }));
    expect(bad.find((c) => c.id === "complete")!.ok).toBe(false);
    const missing = eligibilityChecks(song(98, { hottest_bar: { bar: "Not in lyrics", score: 98 } }));
    expect(missing.find((c) => c.id === "excerpt")!.ok).toBe(false);
  });
  it("classifies only from supported source analysis", () => {
    const s = song(97);
    const src = exhibitSource(s, s.hottest_bar.bar);
    expect(src.classes).toEqual(expect.arrayContaining(["metaphor", "technical", "philosophical"]));
    expect(src.classes).not.toContain("entendre");
  });
});

describe("chambers", () => {
  it("defines 96–100 with induction beginning at 97", () => {
    expect(CHAMBERS.map((c) => [c.score, c.name, c.permanent])).toEqual([
      [96, "The Threshold", false], [97, "Hall of Distinction", true], [98, "The Inner Sanctum", true], [99, "The Pinnacle", true], [100, "The Monument", true],
    ]);
    expect(RUBRIC.reduce((n, r) => n + r.max, 0)).toBe(100);
    expect(chamberFor(95)).toBeUndefined();
  });
});

describe("curatorial workflow", () => {
  it("uses a stable exhibit id so reimports never duplicate", () => {
    expect(exhibitIdFor(song(97))).toBe(exhibitIdFor({ ...song(97), uniqueId: "different-import" }));
    const r = open(song(97));
    expect(openRecord(song(97), "x", r)).toBe(r);
  });
  it("a qualifying score creates a candidate, not an inductee", () => {
    expect(open(song(97)).induction_status).toBe("eligible");
    expect(open(song(96)).induction_status).toBe("under-review");
  });
  it("induction requires review, rationale, date and a valid source", () => {
    const s = song(97);
    let r = open(s);
    expect(transition(r, "inducted", "c", "", s, {}).ok).toBe(false); // must be under review first
    r = (transition(r, "under-review", "c", "", s, {}) as any).record;
    expect(decisionBlockers(r, "inducted", s)).toEqual(expect.arrayContaining(["Record a curatorial rationale.", "Assign an induction date."]));
    const res = transition(ready(r), "inducted", "c", "Approved", s, {});
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.record).toMatchObject({ induction_status: "inducted", chamber: 97, exhibit_number: 1 });
      expect(res.record.review_history.map((e) => e.action)).toEqual(["opened", "status", "rationale", "induction-date", "status"]);
    }
  });
  it("incomplete analyses cannot be inducted", () => {
    const s = song(98, { export_status: "partial" });
    const r = ready((transition(open(s), "under-review", "c", "", s, {}) as any).record);
    const res = transition(r, "inducted", "c", "", s, {});
    expect(res.ok).toBe(false);
  });
  it("99 and 100 need an approving independent review with comparative justification", () => {
    const s = song(99);
    let r = ready((transition(open(s), "under-review", "c", "", s, {}) as any).record);
    expect(transition(r, "inducted", "c", "", s, {}).ok).toBe(false);
    r = addIndependentReview(r, { reviewer: "Second Curator", recommendation: "approve", comparativeJustification: "Compared against the 98-level exhibits, the layering is stronger on every axis." }, "c");
    const res = transition(r, "inducted", "c", "", s, {});
    expect(res.ok && res.record.chamber).toBe(99);
  });
  it("96 is recognized in The Threshold and cannot be inducted", () => {
    const s = song(96);
    const r = ready(open(s));
    expect(transition(r, "inducted", "c", "", s, {}).ok).toBe(false);
    const res = transition(r, "recognized", "c", "", s, {});
    expect(res.ok && res.record).toMatchObject({ induction_status: "recognized", chamber: 96 });
  });
  it("never overwrites the original score; a different approved score needs a reason", () => {
    const r = open(song(98));
    expect(setApprovedScore(r, 97, "", "c").ok).toBe(false);
    const res = setApprovedScore(r, 97, "Comparative calibration", "c");
    expect(res.ok && res.record).toMatchObject({ original_score: 98, approved_score: 97 });
  });
  it("a changed source flags the exhibit and blocks decisions until accepted; public exhibits return to review", () => {
    const s = song(97);
    const r1 = (transition(ready((transition(open(s), "under-review", "c", "", s, {}) as any).record), "inducted", "c", "", s, {}) as any).record as HallRecord;
    const changed = { ...s, hottest_bar: { ...s.hottest_bar, why_it_wins: "Edited later." } };
    expect(isSourceChanged(r1, changed)).toBe(true);
    expect(r1.lyric_excerpt).toBe(s.hottest_bar.bar); // the approved snapshot is untouched
    const accepted = acceptSourceUpdate(r1, changed, "c");
    expect(accepted.induction_status).toBe("under-review");
    expect(isSourceChanged(accepted, changed)).toBe(false);
  });
});

describe("registry persistence and statistics", () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it("persists records and derives stats from inducted records only", () => {
    const kv = mem();
    const a = song(97), b = song(99);
    const inducted = (transition(ready((transition(open(a), "under-review", "c", "", a, {}) as any).record), "inducted", "c", "", a, {}) as any).record;
    saveRecord(inducted, kv);
    saveRecord(open(b), kv); // candidate — must not count
    const all = Object.values(readRegistry(kv));
    expect(all).toHaveLength(2);
    expect(hallStats(all)).toMatchObject({ inducted: 1, lyricists: 1, highest: 97, byScore: { 97: 1, 98: 0, 99: 0, 100: 0 } });
    expect(hallStats([]).highest).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { MIDSOMMAR, POETIC_PICTION_ARTWORKS } from "../../data/poetic-piction/gallery";
import { buildSourceOnlyCues } from "../poetic-piction/presentation/buildSourceOnlyCues";
import { buildGalleryEntries } from "../poetic-piction/presentation/galleryEntries";
import { lineSegments } from "../poetic-piction/presentation/lineMarks";
import {
  normalizeIdentity,
  readArtworkLinks,
  resolveArtworkSong,
  saveArtworkLink,
  type ArtworkLink,
  type LibrarySong,
} from "../poetic-piction/presentation/resolveArtworkSong";
import { validatePresentationCues } from "../poetic-piction/presentation/validatePresentationCues";
import type { ArtworkRecord, PresentationRecord } from "../poetic-piction/presentation/types";

// Synthetic fixtures only — no production Library records.
const art = (id: string, artist: string, song: string, extra: Partial<ArtworkRecord> = {}): ArtworkRecord => ({
  id, number: "900", format: "Verse Atlas", metadata: { artist, song },
  art: { src: `${id}.webp`, width: 100, height: 100, alt: id }, ...extra,
});
const song = (id: string, artist: string, title: string, lines: string[][] = [["First line here", "Second line"]], extra: Partial<LibrarySong> = {}): LibrarySong => ({
  id, artist, title, metadata: { artist, song: title }, status: "published", visibility: "public", deletedAt: null,
  lyrics: lines.map((l, i) => ({ section: i ? "Hook" : "Verse", lines: l.map((text, j) => ({ id: `${i}-${j}`, text })) })),
  lyricsHash: `h-${id}`, ...extra,
});

describe("normalizeIdentity", () => {
  it("normalizes case, quotes, & and punctuation but keeps qualifiers", () => {
    expect(normalizeIdentity("JD’s Revenge")).toBe(normalizeIdentity("jd's revenge"));
    expect(normalizeIdentity("Ransom & Mayor")).toBe(normalizeIdentity("ransom and mayor"));
    expect(normalizeIdentity("BOMAYE")).toBe("bomaye");
    expect(normalizeIdentity("Neo (Freestyle)")).not.toBe(normalizeIdentity("Neo"));
    expect(normalizeIdentity("Song (Remix)")).not.toBe(normalizeIdentity("Song"));
  });
});

describe("resolveArtworkSong", () => {
  const a = art("a1", "Ransom", "The Desolate One");

  it("links a unique exact artist+title match and is playable without any art map", () => {
    const r = resolveArtworkSong(a, [song("s1", "Ransom", "The Desolate One"), song("s2", "Other", "Track")], {});
    expect(r).toMatchObject({ readiness: "ready-source", songId: "s1", method: "unique-metadata" });
  });
  it("never cross-links the same title by a different artist", () => {
    const r = resolveArtworkSong(a, [song("s1", "Someone Else", "The Desolate One")], {});
    expect(r.readiness).toBe("link-needed");
    expect(r.songId).toBeUndefined();
    expect(r.candidates.map((c) => c.songId)).toEqual(["s1"]); // offered in the picker, not linked
  });
  it("leaves ambiguous matches unresolved", () => {
    const r = resolveArtworkSong(a, [song("s1", "Ransom", "The Desolate One"), song("s2", "RANSOM", "the desolate one")], {});
    expect(r.readiness).toBe("ambiguous");
    expect(r.songId).toBeUndefined();
  });
  it("links through a verified alias, but not on a collaboration credit alone", () => {
    const b = art("b1", "Ransom", "Bomaye");
    const lib = [song("s9", "Ransom & Conductor Williams", "BOMAYE")];
    expect(resolveArtworkSong(b, lib, {}).readiness).toBe("link-needed");
    const aliased = { ...b, identityAliases: [{ artist: "Ransom & Conductor Williams", song: "Bomaye", note: "printed credit" }] };
    expect(resolveArtworkSong(aliased, lib, {})).toMatchObject({ readiness: "ready-source", songId: "s9" });
  });
  it("preserves version qualifiers", () => {
    const r = resolveArtworkSong(art("n", "Ransom", "Neo (Freestyle)"), [song("s1", "Ransom", "Neo")], {});
    expect(r.readiness).toBe("link-needed");
  });
  it("explicit and saved links win over metadata suggestions", () => {
    const lib = [song("s1", "Ransom", "The Desolate One"), song("s7", "X", "Y")];
    expect(resolveArtworkSong({ ...a, linkedSongId: "s7" }, lib, {})).toMatchObject({ songId: "s7", method: "explicit" });
    const links: Record<string, ArtworkLink> = { a1: { artworkId: "a1", songId: "s7", method: "admin-confirmed", linkedAt: "" } };
    expect(resolveArtworkSong(a, lib, links)).toMatchObject({ songId: "s7", method: "admin-confirmed" });
  });
  it("does not play unapproved lyrics, and reports removed or empty sources", () => {
    expect(resolveArtworkSong(a, [song("s1", "Ransom", "The Desolate One", undefined, { status: "draft" })], {}).readiness).toBe("approval-needed");
    expect(resolveArtworkSong(a, [song("s1", "Ransom", "The Desolate One", undefined, { visibility: "private" })], {}).readiness).toBe("approval-needed");
    const links: Record<string, ArtworkLink> = { a1: { artworkId: "a1", songId: "gone", method: "admin-confirmed", linkedAt: "" } };
    expect(resolveArtworkSong(a, [], links).readiness).toBe("source-missing");
    expect(resolveArtworkSong(a, [song("s1", "Ransom", "The Desolate One", [[" "]])], {}).readiness).toBe("source-missing");
    expect(resolveArtworkSong(a, [song("s1", "Ransom", "The Desolate One", undefined, { deletedAt: "2026-01-01" })], {}).readiness).toBe("link-needed");
  });
  it("becomes ready when the song is approved later (artwork before song)", () => {
    const draft = song("s1", "Ransom", "The Desolate One", undefined, { status: "draft" });
    expect(resolveArtworkSong(a, [], {}).readiness).toBe("link-needed");
    expect(resolveArtworkSong(a, [draft], {}).readiness).toBe("approval-needed");
    expect(resolveArtworkSong(a, [{ ...draft, status: "published" }], {}).readiness).toBe("ready-source");
  });
});

describe("artwork link storage", () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it("automatic links never overwrite an existing link; admin links replace", () => {
    const kv = mem();
    expect(saveArtworkLink({ artworkId: "a", songId: "s1", method: "unique-metadata", linkedAt: "t" }, kv)).toBe(true);
    expect(saveArtworkLink({ artworkId: "a", songId: "s2", method: "unique-metadata", linkedAt: "t" }, kv)).toBe(false);
    expect(readArtworkLinks(kv).a.songId).toBe("s1");
    saveArtworkLink({ artworkId: "a", songId: "s3", method: "admin-confirmed", linkedAt: "t" }, kv);
    expect(readArtworkLinks(kv).a).toMatchObject({ songId: "s3", method: "admin-confirmed" });
  });
});

describe("buildSourceOnlyCues", () => {
  const s = song("s1", "A", "B", [
    ["Same line twice", "Same line twice", "one two three four five six seven eight nine ten eleven twelve", ""],
    ["Hook line, hook line"],
  ]);
  const { lines, cues } = buildSourceOnlyCues(s);

  it("keeps every line verbatim in section/source order with occurrence ids", () => {
    expect(lines.map((l) => l.text)).toEqual(["Same line twice", "Same line twice", "one two three four five six seven eight nine ten eleven twelve", "", "Hook line, hook line"]);
    expect(lines.map((l) => l.id)).toEqual(["s0-l0", "s0-l1", "s0-l2", "s0-l3", "s1-l0"]);
    expect(lines.map((l) => l.section)).toEqual(["Verse", "Verse", "Verse", "Verse", "Hook"]);
  });
  it("cues are exact, non-overlapping literal spans covering every word, with no meaning attached", () => {
    for (const c of cues) {
      expect(lines[c.lineIndex].text.slice(c.start, c.end)).toBe(c.phrase);
      expect(c.zone + c.label + c.note).toBe("");
      expect(c.pair).toBeUndefined();
    }
    const words = (t: string) => t.split(/\s+/).filter(Boolean);
    lines.forEach((l, i) => expect(cues.filter((c) => c.lineIndex === i).flatMap((c) => words(c.phrase))).toEqual(words(l.text)));
    expect(cues.filter((c) => c.lineIndex === 2)).toHaveLength(2); // 12 words → two balanced groups
    expect(validatePresentationCues({ lines, cues, zones: {}, mode: "source-only" }).valid).toBe(true);
  });
  it("identical lines never cross-highlight", () => {
    const first = cues.findIndex((c) => c.lineIndex === 0);
    expect(lineSegments(lines[1].text, 1, cues, first)).toEqual([{ text: lines[1].text, kind: "plain" }]);
  });
  it("source-only validation rejects invented zones, labels or pairs", () => {
    const bad = cues.map((c, i) => (i === 0 ? { ...c, zone: "face", label: "A hidden meaning" } : c));
    expect(validatePresentationCues({ lines, cues: bad, zones: {}, mode: "source-only" }).valid).toBe(false);
  });
});

describe("buildGalleryEntries", () => {
  const lib = [
    song("lib-desolate", "Ransom", "The Desolate One", [["Peek through these alleys", "God's amongst us"]]),
    song("lib-other", "Skyzoo", "Kitchen Table", [["Different words entirely"]]),
  ];
  const artworks = [
    art("art-desolate", "Ransom", "The Desolate One"),
    art("art-desolate-2", "Ransom", "The Desolate One", { linkedSongId: "lib-desolate" }),
    art("art-kitchen", "Skyzoo", "Kitchen Table"),
    art("art-unknown", "Nobody", "Nothing"),
  ];
  const { entries } = buildGalleryEntries([MIDSOMMAR], artworks, lib, {});
  const byId = Object.fromEntries(entries.map((e) => [e.id, e]));

  it("keeps the mapped Midsommar record untouched", () => {
    expect(byId["pp-001-midsommar"]).toBe(MIDSOMMAR);
    expect((byId["pp-001-midsommar"] as PresentationRecord).cues).toHaveLength(25);
  });
  it("each artwork plays its own song's lyrics, title and counts", () => {
    const d = byId["art-desolate"] as PresentationRecord;
    const k = byId["art-kitchen"] as PresentationRecord;
    expect(d).toMatchObject({ status: "published", mode: "source-only", metadata: { song: "The Desolate One" } });
    expect(d.lines.map((l) => l.text)).toEqual(["Peek through these alleys", "God's amongst us"]);
    expect(k.lines.map((l) => l.text)).toEqual(["Different words entirely"]);
    expect(k.art.src).toBe("art-kitchen.webp");
    expect(d.cues.length).not.toBe(25);
  });
  it("two artworks for one song share lyrics but keep their own images", () => {
    const d1 = byId["art-desolate"] as PresentationRecord;
    const d2 = byId["art-desolate-2"] as PresentationRecord;
    expect(d2.lines).toEqual(d1.lines);
    expect(d2.art.src).not.toBe(d1.art.src);
    expect(d2.source.linkMethod).toBe("explicit");
  });
  it("unresolved artwork stays discoverable with a status", () => {
    expect(byId["art-unknown"]).toMatchObject({ status: "preview", readiness: "link-needed" });
  });
  it("never writes to the song records", () => {
    const snapshot = JSON.stringify(lib);
    buildGalleryEntries([MIDSOMMAR], artworks, lib, {});
    expect(JSON.stringify(lib)).toBe(snapshot);
  });
});

describe("registry artwork against current Library identities", () => {
  // Identity strings as they appear in the user's Library (no lyrics needed here).
  const lib = [
    song("ransom-the-desolate-one", "Ransom", "The Desolate One"),
    song("ransom-bomaye", "Ransom & Conductor Williams", "BOMAYE"),
    song("ransom-late-nights-early-mournings", "Ransom", "Late Nights Early Mournings"),
    song("ransom-midsommar", "Ransom & Nicholas Craven", "Midsommar"),
  ];
  const result = Object.fromEntries(POETIC_PICTION_ARTWORKS.map((a) => [a.id, resolveArtworkSong(a, lib, {})]));
  it("auto-links The Desolate One and Bomaye; spelling difference and missing song need an admin", () => {
    expect(result["ransom-the-desolate-one"]).toMatchObject({ readiness: "ready-source", songId: "ransom-the-desolate-one" });
    expect(result["ransom-bomaye"]).toMatchObject({ readiness: "ready-source", songId: "ransom-bomaye" });
    expect(result["ransom-late-nights-early-mornings"].readiness).toBe("link-needed");
    expect(result["ransom-neo-freestyle"].readiness).toBe("link-needed");
  });
});

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LYRIC_DIAGNOSTICS_SCHEMA,
  LYRIC_DIAGNOSTICS_SCHEMA_SHA256,
} from "../../../../supabase/functions/song-soliloquy-analyze/lyricDiagnosticsSchema.ts";
import { validateAgainstSchema } from "../../../../supabase/functions/song-soliloquy-analyze/jsonSchemaLite.ts";
import {
  DIAGNOSTICS_MODEL_SCHEMA,
  finalizeDiagnostics,
  lockSource,
  validateDiagnostics,
  type LockedSource,
  type LyricDiagnostics,
} from "../../../../supabase/functions/song-soliloquy-analyze/diagnosticsContract.ts";
import {
  DIAGNOSTICS_SYSTEM_PROMPT,
  buildDiagnosticsEnvelope,
  normalizeDiagnosticsMetadata,
} from "../../../../supabase/functions/song-soliloquy-analyze/diagnosticsPrompt.ts";
import { DEEP_DIVE_ENGINE_V2_MARKDOWN } from "../../../../supabase/functions/song-soliloquy-analyze/deepDiveEngineV2.ts";

const FN_DIR = resolve(process.cwd(), "supabase/functions/song-soliloquy-analyze");
const SUPPLIED_SCHEMA_SHA256 = "a4c46a4444c392b66a51ab9fa5553bb9d4234c1920f918f126d935cd8d4dd72f";
const CTX = { requestedScope: "passage" as const, recordingVerified: false, researchAvailable: false };

// Synthetic fixture lines from V2.0 §10 (invented test lines, not lyrics by any artist).
const SECTIONS = [
  { section: "Verse 1", lines: ["I paid my dues, now the room pays attention.", "The bank held my interest while I lost mine."] },
  { section: "Hook", lines: ["I kept my night light", "till the time felt right."] },
];
const a = (line_id: string, phrase: string, start: number | null = null, end: number | null = null) => ({ line_id, phrase, start, end });
const span = (line_id: string, phrase: string, family: string, rhyme_type: string) => ({
  anchor: a(line_id, phrase), family, rhyme_type, confidence: "high" as const, verification: "provisional_text_only" as const,
});

function validFixture(source: LockedSource): LyricDiagnostics {
  return {
    schema_version: "song-soliloquy/lyric-diagnostics-v1",
    engine_version: "2.0",
    source_id: source.source_id,
    export_status: "complete",
    missing_required_fields: [],
    limitations: ["Text-only analysis: no recording or reference research was available."],
    source_context: {
      metadata: { artist: null, song: null, project: null, featured_artists: [], producer: null, release_date: null, version: null },
      scope: "passage",
      source_basis: "text_only",
      overall_mood: "Reflective",
      narrator: "First-person speaker",
      themes: ["Earned attention"],
      central_tension: "What the speaker gave versus what the room now gives back.",
    },
    song_synopsis: "A short passage about dues, interest, and timing.",
    coverage: { reviewed_line_ids: ["V1.L01", "V1.L02", "HOOK.L01", "HOOK.L02"], total_line_count: 4, reviewed_count: 4 },
    bar_analysis: [
      { anchors: [a("V1.L01", "I paid my dues, now the room pays attention.")], unit_type: "line", breakdown: "b", deeper_read: "d", technical_notes: "t", why_it_hits: "w" },
      { anchors: [a("V1.L02", "The bank held my interest while I lost mine.")], unit_type: "line", breakdown: "b", deeper_read: "d", technical_notes: "t", why_it_hits: "w" },
      { anchors: [a("HOOK.L01", "I kept my night light"), a("HOOK.L02", "till the time felt right.")], unit_type: "couplet", breakdown: "b", deeper_read: "d", technical_notes: "t", why_it_hits: "w" },
    ],
    devices: [
      {
        id: "D01",
        anchors: [a("V1.L02", "interest")],
        types: ["double_entendre"],
        meaning_layers: [
          { meaning: "Financial interest held by the bank", evidence: "\"The bank held\"" },
          { meaning: "The speaker's attention or engagement", evidence: "\"while I lost mine\"" },
        ],
        mechanism: "Polysemy pivots on the parallel clause.",
        confidence: "high",
        support_status: "supported",
      },
    ],
    rhyme_maps: [
      {
        section_id: "HOOK",
        end_scheme: "A A",
        lines: [
          { line_id: "HOOK.L01", end_span: span("HOOK.L01", "light", "A", "perfect"), internal_spans: [span("HOOK.L01", "night", "A", "internal")] },
          { line_id: "HOOK.L02", end_span: span("HOOK.L02", "right", "A", "perfect"), internal_spans: [] },
        ],
        technical_effect: "The shared stressed vowel binds the couplet.",
        verification: "provisional_text_only",
      },
    ],
    cultural_references: [],
    key_bars: [{ anchors: [a("V1.L02", "The bank held my interest while I lost mine.")], classifications: ["punchline"], reason: "r" }],
    hottest_bar: {
      anchors: [a("V1.L01", "paid my dues, now the room pays attention")],
      selection_status: "independent_editorial_selection",
      score: 83,
      score_components: { wordplay: 18, originality: 17, technical_construction: 12, emotional_philosophical_force: 12, quotability: 9, delivery_potential: 7, representation: 8 },
      score_basis: "provisional_text_only",
      why_it_wins: "w", surface_meaning: "s", deeper_read: "d", technical_craft: "t", emotional_philosophical_weight: "e", discussion_value: "v",
    },
    quotables: [{ anchors: [a("V1.L01", "I paid my dues, now the room pays attention.")], context_required: false, use_note: "Stands alone." }],
    points_of_analysis: ["Lexical reuse turns obligation into attention."],
    food_for_thought: "The prevailing wisdom is that attention is earned before it is paid.",
  };
}

async function setup() {
  const source = await lockSource(SECTIONS);
  return { source, fixture: validFixture(source) };
}
const codes = (r: ReturnType<typeof validateDiagnostics>) => r.validation.errors.map((e) => e.code);

describe("lyric diagnostics schema", () => {
  it("stores the supplied schema verbatim and embeds the same document", () => {
    const bytes = readFileSync(resolve(FN_DIR, "song-soliloquy-lyric-diagnostics.schema.json"));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(SUPPLIED_SCHEMA_SHA256);
    expect(LYRIC_DIAGNOSTICS_SCHEMA_SHA256).toBe(SUPPLIED_SCHEMA_SHA256);
    expect(LYRIC_DIAGNOSTICS_SCHEMA).toEqual(JSON.parse(bytes.toString("utf8")));
  });

  it("derives a strict-mode generation schema: supported keywords only, all fields required, closed objects", () => {
    const dropped = ["$schema", "$id", "title", "description", "minLength", "uniqueItems", "format", "pattern", "const"];
    const visit = (node: unknown, path: string) => {
      if (Array.isArray(node)) return node.forEach((n, i) => visit(n, `${path}/${i}`));
      if (!node || typeof node !== "object") return;
      const obj = node as Record<string, unknown>;
      for (const [key, child] of Object.entries(obj)) {
        if (key === "properties" || key === "$defs") {
          for (const [name, sub] of Object.entries(child as object)) visit(sub, `${path}/${key}/${name}`);
          continue;
        }
        expect(dropped, `${path}/${key}`).not.toContain(key);
        visit(child, `${path}/${key}`);
      }
      if (obj.properties) {
        expect(obj.additionalProperties, path).toBe(false);
        expect([...(obj.required as string[])].sort(), path).toEqual(Object.keys(obj.properties as object).sort());
      }
    };
    visit(DIAGNOSTICS_MODEL_SCHEMA, "");
    expect(DIAGNOSTICS_MODEL_SCHEMA.properties.schema_version).toEqual({ enum: ["song-soliloquy/lyric-diagnostics-v1"], type: "string" });
    expect(DIAGNOSTICS_MODEL_SCHEMA.properties.cultural_references.items.properties.sources.items.properties.title).toEqual({ type: "string" });
  });

  it("enforces the full schema server-side, including keywords dropped for generation", async () => {
    const { fixture } = await setup();
    expect(validateAgainstSchema(fixture, LYRIC_DIAGNOSTICS_SCHEMA)).toEqual([]);
    const bad = { ...fixture, food_for_thought: "In the end, dues matter.", song_synopsis: 5, extra: true };
    const paths = validateAgainstSchema(bad, LYRIC_DIAGNOSTICS_SCHEMA).map((i) => i.path);
    expect(paths).toEqual(expect.arrayContaining(["/food_for_thought", "/song_synopsis", "/extra"]));
  });
});

describe("lockSource", () => {
  it("assigns stable section and line IDs and preserves exact text", async () => {
    const source = await lockSource([
      { section: "Intro", lines: ["  yeah (uh)  "] },
      { section: "Verse 1: Guest", lines: ["one", "two"] },
      { section: "Hook", lines: ["h"] },
      { section: "Verse", lines: ["three"] },
      { section: "Hook", lines: ["h"] },
      { section: "Lyrics", lines: ["x"] },
    ]);
    const ids = source.sections.map((s) => s.lines.map((l) => l.line_id));
    expect(ids).toEqual([["INTRO.L01"], ["V1.L01", "V1.L02"], ["HOOK.L01"], ["V2.L01"], ["HOOK-2.L01"], ["S1.L01"]]);
    expect(source.sections[0].lines[0].text).toBe("  yeah (uh)  ");
    expect(source.total_line_count).toBe(7);
    expect(source.source_id).toMatch(/^lyr-[0-9a-f]{16}$/);
    expect((await lockSource(SECTIONS)).source_id).toBe((await lockSource(SECTIONS)).source_id);
  });
});

describe("validateDiagnostics", () => {
  it("accepts a valid result, resolves unique anchors to code-point offsets, and finalizes complete", async () => {
    const { source, fixture } = await setup();
    const r = validateDiagnostics(fixture, source, CTX);
    expect(r.validation.errors).toEqual([]);
    expect(r.diagnostics!.devices[0].anchors[0]).toMatchObject({ start: 17, end: 25 });
    expect(fixture.devices[0].anchors[0].start).toBeNull(); // input is never mutated
    expect(finalizeDiagnostics(r.diagnostics!, r.validation).export_status).toBe("complete");
  });

  it("rejects ambiguous, paraphrased, unknown-line, and mis-offset anchors", async () => {
    const { source, fixture } = await setup();
    fixture.rhyme_maps[0].lines[0].end_span!.anchor = a("HOOK.L01", "ight");
    fixture.key_bars[0].anchors = [a("V1.L02", "The bank kept my interest")];
    fixture.quotables[0].anchors = [a("V9.L01", "I paid")];
    fixture.devices[0].anchors = [a("V1.L02", "interest", 3, 11)];
    const r = validateDiagnostics(fixture, source, CTX);
    expect(codes(r)).toEqual(expect.arrayContaining(["ANCHOR_AMBIGUOUS", "ANCHOR_NOT_FOUND", "ANCHOR_LINE", "ANCHOR_OFFSETS"]));
    expect(finalizeDiagnostics(r.diagnostics!, r.validation).export_status).toBe("incomplete");
  });

  it("measures offsets in Unicode code points, not UTF-16 units", async () => {
    const source = await lockSource([{ section: "Verse 1", lines: ["🔥 fire on fire"] }]);
    const fixture = validFixture(source);
    const check = (start: number) => {
      const f = { ...fixture, devices: [{ ...fixture.devices[0], anchors: [a("V1.L01", "fire", start, start + 4)] }] };
      return codes(validateDiagnostics(f, source, CTX));
    };
    expect(check(10)).not.toContain("ANCHOR_OFFSETS");
    expect(check(11)).toContain("ANCHOR_OFFSETS");
  });

  it("recomputes the rubric total and enforces entendre layers", async () => {
    const { source, fixture } = await setup();
    fixture.hottest_bar!.score = 97;
    fixture.devices[0].meaning_layers = [fixture.devices[0].meaning_layers[0]];
    const r = validateDiagnostics(fixture, source, CTX);
    expect(codes(r)).toEqual(expect.arrayContaining(["RUBRIC_TOTAL", "ENTENDRE_LAYERS"]));
    expect(finalizeDiagnostics(r.diagnostics!, r.validation).missing_required_fields).toEqual(
      expect.arrayContaining(["hottest_bar", "devices"]),
    );
  });

  it("checks coverage against the locked source, not the model's claim", async () => {
    const { source, fixture } = await setup();
    fixture.coverage = { reviewed_line_ids: ["V1.L01", "V1.L02"], total_line_count: 4, reviewed_count: 2 };
    const r = validateDiagnostics(fixture, source, CTX);
    expect(codes(r)).toContain("COVERAGE_GAP");
    expect(r.validation.coverage.missing_line_ids).toEqual(["HOOK.L01", "HOOK.L02"]);
    expect(finalizeDiagnostics(r.diagnostics!, r.validation).missing_required_fields).toContain("coverage");
  });

  it("refuses claims of recordings or research that the application did not provide", async () => {
    const { source, fixture } = await setup();
    fixture.source_context.source_basis = "recording_verified";
    fixture.rhyme_maps[0].verification = "recording_verified";
    fixture.cultural_references = [{
      anchors: [a("V1.L02", "bank")], entity_or_work: null, category: "finance", reference_type: "generic language",
      factual_context: null, relevant_date: null, lyric_relevance: "r", confidence: "low", verification: "verified",
      sources: [{ title: "Invented", url: "https://example.com/x", accessed_date: null }],
    }];
    const r = validateDiagnostics(fixture, source, CTX);
    expect(codes(r)).toEqual(expect.arrayContaining(["UNVERIFIED_RECORDING_CLAIM", "UNVERIFIED_RESEARCH_CLAIM", "SOURCES_WITHOUT_RESEARCH"]));
  });
});

describe("diagnostics request", () => {
  it("sends locked IDs as untrusted data and the verbatim V2.0 master as instructions", async () => {
    const source = await lockSource(SECTIONS);
    const metadata = normalizeDiagnosticsMetadata({ artist: " ", song: "Test", featured_artists: "A, ,B" });
    expect(metadata).toMatchObject({ artist: null, song: "Test", featured_artists: ["A", "B"] });
    const envelope = buildDiagnosticsEnvelope(source, metadata, "passage", { allowReferenceResearch: true });
    expect(envelope).toMatchObject({ source_id: source.source_id, total_line_count: 4, recording_verified: false, reference_research_available: false });
    expect(envelope.lyrics[1].lines[0]).toEqual({ line_id: "HOOK.L01", text: "I kept my night light" });
    expect(DIAGNOSTICS_SYSTEM_PROMPT).toContain(DEEP_DIVE_ENGINE_V2_MARKDOWN);
    expect(DIAGNOSTICS_SYSTEM_PROMPT).toContain("WEBSITE RUNTIME DIRECTIVE");
  });
});

describe("multi-line structural diagnostics", () => {
  it("accepts a distributed connection without treating it as a couplet", async () => {
    const source = await lockSource(SECTIONS);
    const fixture = validFixture(source);
    fixture.devices.push({
      id: "D02", types: ["bar_coupling", "callback"],
      anchors: [a("V1.L01", "paid my dues"), a("HOOK.L02", "time felt right")],
      mechanism: "The end returns to the earlier idea of waiting for a payoff.",
      meaning_layers: [{ meaning: "Waiting for a payoff", evidence: "paid my dues; time felt right" }], confidence: "medium", support_status: "possible",
    });
    expect(validateDiagnostics(fixture, source, CTX).validation.valid).toBe(true);
    const pair = fixture.bar_analysis.find((unit) => unit.unit_type === "couplet")!;
    pair.anchors = fixture.devices[1].anchors;
    expect(validateDiagnostics(fixture, source, CTX).validation.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "COUPLET_LINES" })]),
    );
  });

  it("rejects a coupling made from two phrases on a single line", async () => {
    const source = await lockSource(SECTIONS);
    const fixture = validFixture(source);
    fixture.devices[0].types = ["bar_coupling", "linked_wordplay"];
    fixture.devices[0].anchors = [a("V1.L02", "bank"), a("V1.L02", "interest")];
    expect(validateDiagnostics(fixture, source, CTX).validation.errors).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: "COUPLING_LINES" })]),
    );
  });
});

it("rejects a scope swap and duplicate key bars in a line evaluation", async () => {
  const source = await lockSource(SECTIONS);
  const fixture = validFixture(source);
  const key = { anchors: [a("V1.L01", "paid my dues")], classifications: ["wordplay"], reason: "Uses an idiom." };
  fixture.key_bars = [key, structuredClone(key)];
  const result = validateDiagnostics(fixture, source, { ...CTX, requestedScope: "single_line" });
  expect(result.validation.errors.map((issue) => issue.code)).toEqual(
    expect.arrayContaining(["SCOPE_MISMATCH", "DUPLICATE_KEY_BAR", "SINGLE_LINE_KEY_BAR"]),
  );
});

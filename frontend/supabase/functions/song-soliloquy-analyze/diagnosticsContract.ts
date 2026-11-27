/**
 * Analyze Lyrics (Deep Dive V2.0 Mode B) — server-owned contract for the
 * song-soliloquy/lyric-diagnostics-v1 response profile (spec §11.1–§11.3):
 * source locking with stable line IDs, full schema enforcement, exact-anchor
 * resolution in Unicode code points, coverage/rubric/claim checks, and status.
 * Pure TypeScript (no Deno APIs) so the website tests can exercise it directly.
 */
import { LYRIC_DIAGNOSTICS_SCHEMA } from "./lyricDiagnosticsSchema.ts";
import { toStrictModelSchema, validateAgainstSchema } from "./jsonSchemaLite.ts";

export const DIAGNOSTICS_SCHEMA_VERSION = "song-soliloquy/lyric-diagnostics-v1";
export const DIAGNOSTICS_ENGINE_VERSION = "2.0";
export const DIAGNOSTICS_SCOPES = ["full_song", "verse", "passage", "single_line", "unknown"] as const;
export type DiagnosticsScope = (typeof DIAGNOSTICS_SCOPES)[number];
export const isDiagnosticsScope = (v: unknown): v is DiagnosticsScope =>
  typeof v === "string" && (DIAGNOSTICS_SCOPES as readonly string[]).includes(v);

/** Generation-time copy of the schema in the strict structured-output subset. */
export const DIAGNOSTICS_MODEL_SCHEMA = toStrictModelSchema(LYRIC_DIAGNOSTICS_SCHEMA);

// ── Response profile types (mirror song-soliloquy-lyric-diagnostics.schema.json) ──
export type Confidence = "high" | "medium" | "low";
export type SpanVerification = "recording_verified" | "provisional_text_only" | "unresolved";
export interface Anchor { line_id: string; phrase: string; start: number | null; end: number | null }
export interface BarUnit {
  anchors: Anchor[];
  unit_type: "line" | "musical_bar" | "couplet" | "passage";
  breakdown: string;
  deeper_read: string;
  technical_notes: string;
  why_it_hits: string;
}
export interface MeaningLayer { meaning: string; evidence: string }
export interface Device {
  id: string;
  anchors: Anchor[];
  types: string[];
  meaning_layers: MeaningLayer[];
  mechanism: string;
  confidence: Confidence;
  support_status: "supported" | "possible" | "unresolved";
}
export interface RhymeSpan { anchor: Anchor; family: string; rhyme_type: string; confidence: Confidence; verification: SpanVerification }
export interface RhymeLine { line_id: string; end_span: RhymeSpan | null; internal_spans: RhymeSpan[] }
export interface RhymeMap { section_id: string; end_scheme: string; lines: RhymeLine[]; technical_effect: string; verification: SpanVerification }
export interface ReferenceSource { title: string; url: string; accessed_date: string | null }
export interface CulturalReference {
  anchors: Anchor[];
  entity_or_work: string | null;
  category: string;
  reference_type: string;
  factual_context: string | null;
  relevant_date: string | null;
  lyric_relevance: string;
  confidence: Confidence;
  verification: "verified" | "user_supplied" | "unverified" | "unresolved";
  sources: ReferenceSource[];
}
export interface KeyBar { anchors: Anchor[]; classifications: string[]; reason: string }
export interface ScoreComponents {
  wordplay: number;
  originality: number;
  technical_construction: number;
  emotional_philosophical_force: number;
  quotability: number;
  delivery_potential: number;
  representation: number;
}
export interface HottestBar {
  anchors: Anchor[];
  selection_status: "independent_editorial_selection";
  score: number;
  score_components: ScoreComponents;
  score_basis: "recording_verified" | "provisional_text_only" | "mixed";
  why_it_wins: string;
  surface_meaning: string;
  deeper_read: string;
  technical_craft: string;
  emotional_philosophical_weight: string;
  discussion_value: string;
}
export interface Quotable { anchors: Anchor[]; context_required: boolean; use_note: string }
export interface DiagnosticsSourceMetadata {
  artist: string | null;
  song: string | null;
  project: string | null;
  featured_artists: string[];
  producer: string | null;
  release_date: string | null;
  version: string | null;
}
export interface LyricDiagnostics {
  schema_version: typeof DIAGNOSTICS_SCHEMA_VERSION;
  engine_version: typeof DIAGNOSTICS_ENGINE_VERSION;
  source_id: string;
  export_status: "complete" | "incomplete";
  missing_required_fields: string[];
  limitations: string[];
  source_context: {
    metadata: DiagnosticsSourceMetadata;
    scope: DiagnosticsScope;
    source_basis: "text_only" | "recording_verified" | "mixed";
    overall_mood: string | null;
    narrator: string | null;
    themes: string[];
    central_tension: string | null;
  };
  song_synopsis: string | null;
  coverage: { reviewed_line_ids: string[]; total_line_count: number; reviewed_count: number };
  bar_analysis: BarUnit[];
  devices: Device[];
  rhyme_maps: RhymeMap[];
  cultural_references: CulturalReference[];
  key_bars: KeyBar[];
  hottest_bar: HottestBar | null;
  quotables: Quotable[];
  points_of_analysis: string[];
  food_for_thought: string | null;
}

export const RUBRIC_MAX: Record<keyof ScoreComponents, number> = {
  wordplay: 20,
  originality: 20,
  technical_construction: 15,
  emotional_philosophical_force: 15,
  quotability: 10,
  delivery_potential: 10,
  representation: 10,
};

// ── Locked source ────────────────────────────────────────────────────────────
export interface LockedLine { line_id: string; text: string }
export interface LockedSection { section_id: string; label: string; lines: LockedLine[] }
export interface LockedSource { source_id: string; sections: LockedSection[]; total_line_count: number }

const SECTION_CODES: [RegExp, string][] = [
  [/^pre[\s-]?(hook|chorus)/i, "PRE"],
  [/^post[\s-]?(hook|chorus)/i, "POST"],
  [/^(hook|chorus|refrain)/i, "HOOK"],
  [/^intro/i, "INTRO"],
  [/^outro/i, "OUTRO"],
  [/^bridge/i, "BRIDGE"],
  [/^interlude/i, "INTERLUDE"],
  [/^break/i, "BREAK"],
  [/^skit/i, "SKIT"],
];

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Lock the supplied lyrics (spec §2 step 3, §11.1): keep every line's exact text
 * and assign stable IDs such as V1.L04, HOOK.L02, HOOK-2.L01. The source_id is a
 * content hash, so re-locking identical lyrics yields identical IDs.
 */
export async function lockSource(sections: { section: string; lines: string[] }[]): Promise<LockedSource> {
  const used = new Map<string, number>();
  let verses = 0;
  let generic = 0;
  const locked = sections.map((s): LockedSection => {
    const label = s.section.trim();
    let code: string;
    const verse = /^verse\s*(\d+)?/i.exec(label);
    if (verse) code = `V${verse[1] ?? ++verses}`;
    else code = SECTION_CODES.find(([re]) => re.test(label))?.[1] ?? `S${++generic}`;
    if (verse && verse[1]) verses = Math.max(verses, Number(verse[1]));
    const seen = used.get(code) ?? 0;
    used.set(code, seen + 1);
    const sectionId = seen === 0 ? code : `${code}-${seen + 1}`;
    const width = Math.max(2, String(s.lines.length).length);
    return {
      section_id: sectionId,
      label: s.section,
      lines: s.lines.map((text, i) => ({ line_id: `${sectionId}.L${String(i + 1).padStart(width, "0")}`, text })),
    };
  });
  const total = locked.reduce((n, s) => n + s.lines.length, 0);
  const hash = await sha256Hex(JSON.stringify(locked.map((s) => [s.label, s.lines.map((l) => l.text)])));
  return { source_id: `lyr-${hash.slice(0, 16)}`, sections: locked, total_line_count: total };
}

/** Code-point start offsets of every occurrence of `phrase` in `line`. */
export function findOccurrences(line: string, phrase: string): number[] {
  const text = Array.from(line);
  const needle = Array.from(phrase);
  const hits: number[] = [];
  if (!needle.length) return hits;
  outer: for (let i = 0; i + needle.length <= text.length; i++) {
    for (let j = 0; j < needle.length; j++) if (text[i + j] !== needle[j]) continue outer;
    hits.push(i);
  }
  return hits;
}

// ── Validation ───────────────────────────────────────────────────────────────
export interface DiagnosticsIssue { code: string; path: string; message: string }
export interface DiagnosticsValidation {
  valid: boolean;
  errors: DiagnosticsIssue[];
  warnings: DiagnosticsIssue[];
  coverage: { total: number; reviewed: number; missing_line_ids: string[] };
}
export interface DiagnosticsContext {
  requestedScope: DiagnosticsScope;
  /** The application, not the model, decides whether a recording was analyzed. */
  recordingVerified: boolean;
  /** The application, not the model, decides whether research tools ran. */
  researchAvailable: boolean;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Enforce the full schema and the §11.3 semantic checks. Returns a copy of the
 * model output with unique anchors' offsets resolved, plus the issue report.
 * Never edits lyric text and never upgrades claims; failures stay visible.
 */
export function validateDiagnostics(
  raw: unknown,
  source: LockedSource,
  ctx: DiagnosticsContext,
): { diagnostics: LyricDiagnostics | null; validation: DiagnosticsValidation } {
  const errors: DiagnosticsIssue[] = [];
  const warnings: DiagnosticsIssue[] = [];
  const err = (code: string, path: string, message: string) => errors.push({ code, path, message });
  const warn = (code: string, path: string, message: string) => warnings.push({ code, path, message });
  const fail = (code: string, path: string, message: string) => {
    err(code, path, message);
    return false;
  };
  const allIds = source.sections.flatMap((s) => s.lines.map((l) => l.line_id));
  const result = (diagnostics: LyricDiagnostics | null, missing: string[]) => ({
    diagnostics,
    validation: {
      valid: errors.length === 0,
      errors,
      warnings,
      coverage: { total: source.total_line_count, reviewed: allIds.length - missing.length, missing_line_ids: missing },
    },
  });

  for (const issue of validateAgainstSchema(raw, LYRIC_DIAGNOSTICS_SCHEMA)) err("SCHEMA", issue.path || "/", issue.message);
  if (!isObj(raw)) return result(null, allIds);
  const d = JSON.parse(JSON.stringify(raw)) as LyricDiagnostics;

  const lines = new Map<string, { text: string; order: number; section_id: string }>();
  let order = 0;
  for (const s of source.sections) for (const l of s.lines) lines.set(l.line_id, { text: l.text, order: order++, section_id: s.section_id });

  if (d.source_id !== source.source_id) err("SOURCE_ID", "/source_id", `Expected ${source.source_id}.`);

  // Exact anchors: line exists, phrase is a contiguous substring, offsets identify one occurrence.
  const position = (a: Anchor) => (lines.get(a.line_id)?.order ?? -1) * 1e6 + (a.start ?? 0);
  const checkAnchor = (a: Anchor, path: string, requiredLineId?: string) => {
    if (!isObj(a) || typeof a.line_id !== "string" || typeof a.phrase !== "string") return false;
    const line = lines.get(a.line_id);
    if (!line) return fail("ANCHOR_LINE", `${path}/line_id`, `Unknown line_id ${a.line_id}.`);
    if (requiredLineId && a.line_id !== requiredLineId) {
      err("ANCHOR_LINE", `${path}/line_id`, `Span must anchor its own line ${requiredLineId}.`);
    }
    const hits = findOccurrences(line.text, a.phrase);
    if (!hits.length) return fail("ANCHOR_NOT_FOUND", `${path}/phrase`, `"${a.phrase}" is not in ${a.line_id}.`);
    if (a.start === null && a.end === null) {
      if (hits.length > 1) {
        return fail("ANCHOR_AMBIGUOUS", path, `"${a.phrase}" occurs ${hits.length}× in ${a.line_id}; offsets are required.`);
      }
      a.start = hits[0];
      a.end = hits[0] + Array.from(a.phrase).length;
      return true;
    }
    if (typeof a.start !== "number" || typeof a.end !== "number") {
      return fail("ANCHOR_OFFSETS", path, "start and end must both be integers or both be null.");
    }
    const cps = Array.from(line.text);
    if (a.start < 0 || a.end > cps.length || a.start >= a.end || cps.slice(a.start, a.end).join("") !== a.phrase) {
      return fail("ANCHOR_OFFSETS", path, `Offsets ${a.start}–${a.end} do not select "${a.phrase}" in ${a.line_id}.`);
    }
    return true;
  };
  const checkAnchors = (anchors: unknown, path: string) => {
    const list = arr<Anchor>(anchors);
    const ok = list.map((a, i) => checkAnchor(a, `${path}/${i}`));
    for (let i = 1; i < list.length; i++) {
      if (ok[i] && ok[i - 1] && position(list[i]) < position(list[i - 1])) {
        err("ANCHOR_ORDER", `${path}/${i}`, "Multi-line anchors must follow source order.");
      }
    }
    return list;
  };

  let lastBar = -1;
  arr<BarUnit>(d.bar_analysis).forEach((unit, i) => {
    const list = checkAnchors(unit?.anchors, `/bar_analysis/${i}/anchors`);
    if (unit?.unit_type === "couplet") {
      const ids = [...new Set(list.map((anchor) => anchor?.line_id))];
      const first = lines.get(ids[0]);
      const second = lines.get(ids[1]);
      if (ids.length !== 2 || !first || !second || first.section_id !== second.section_id || second.order !== first.order + 1) {
        err("COUPLET_LINES", `/bar_analysis/${i}/anchors`, "A textual couplet requires two consecutive lines from the same section.");
      }
    }
    if (list[0] && lines.has(list[0].line_id)) {
      const pos = position(list[0]);
      if (pos < lastBar) err("BAR_ORDER", `/bar_analysis/${i}`, "Bar analysis must follow source order.");
      lastBar = Math.max(lastBar, pos);
    }
  });

  const deviceIds = new Set<string>();
  arr<Device>(d.devices).forEach((device, i) => {
    const path = `/devices/${i}`;
    const anchors = checkAnchors(device?.anchors, `${path}/anchors`);
    if (typeof device?.id === "string") {
      if (deviceIds.has(device.id)) err("DEVICE_ID", `${path}/id`, `Duplicate device id ${device.id}.`);
      deviceIds.add(device.id);
    }
    const types = arr<string>(device?.types).map((t) => String(t).toLowerCase().replace(/[\s-]+/g, "_"));
    if (types.includes("bar_coupling") && new Set(anchors.filter((a) => lines.has(a?.line_id)).map((a) => a.line_id)).size < 2) {
      err("COUPLING_LINES", `${path}/anchors`, "A bar coupling requires at least two distinct evaluated lines.");
    }
    const layers = arr<MeaningLayer>(device?.meaning_layers);
    const isDouble = types.includes("double_entendre");
    const isTriple = types.includes("triple_entendre");
    if (isDouble && isTriple) err("ENTENDRE_TYPE", `${path}/types`, "A device cannot be both a double and a triple entendre.");
    if (device?.support_status === "supported" && (isDouble || isTriple)) {
      const need = isTriple ? 3 : 2;
      if (layers.length !== need) {
        err("ENTENDRE_LAYERS", `${path}/meaning_layers`, `A supported ${isTriple ? "triple" : "double"} entendre needs exactly ${need} meaning layers.`);
      }
      const distinct = new Set(layers.map((l) => squash(String(l?.meaning ?? ""))));
      if (distinct.size !== layers.length) err("ENTENDRE_LAYERS", `${path}/meaning_layers`, "Meaning layers must be distinct readings.");
    }
  });

  const sectionLines = new Map(source.sections.map((s) => [s.section_id, new Set(s.lines.map((l) => l.line_id))]));
  const checkSpanClaim = (v: unknown, path: string) => {
    if (v === "recording_verified" && !ctx.recordingVerified) {
      err("UNVERIFIED_RECORDING_CLAIM", path, "No recording was analyzed; findings are provisional (text-only).");
    }
  };
  arr<RhymeMap>(d.rhyme_maps).forEach((map, i) => {
    const path = `/rhyme_maps/${i}`;
    const own = sectionLines.get(map?.section_id);
    if (!own) err("RHYME_SECTION", `${path}/section_id`, `Unknown section_id ${map?.section_id}.`);
    checkSpanClaim(map?.verification, `${path}/verification`);
    arr<RhymeLine>(map?.lines).forEach((row, j) => {
      const rowPath = `${path}/lines/${j}`;
      if (own && !own.has(row?.line_id)) err("RHYME_LINE", `${rowPath}/line_id`, `${row?.line_id} is not in section ${map.section_id}.`);
      const spans = [...(row?.end_span ? [["end_span", row.end_span] as const] : []), ...arr<RhymeSpan>(row?.internal_spans).map((s, k) => [`internal_spans/${k}`, s] as const)];
      for (const [key, span] of spans) {
        if (isObj(span?.anchor)) checkAnchor(span.anchor, `${rowPath}/${key}/anchor`, row?.line_id);
        checkSpanClaim(span?.verification, `${rowPath}/${key}/verification`);
      }
    });
  });

  arr<CulturalReference>(d.cultural_references).forEach((ref, i) => {
    const path = `/cultural_references/${i}`;
    checkAnchors(ref?.anchors, `${path}/anchors`);
    if (!ctx.researchAvailable && ref?.verification === "verified") {
      err("UNVERIFIED_RESEARCH_CLAIM", `${path}/verification`, "No research tool ran in this analysis; a reference cannot be marked verified.");
    }
    if (!ctx.researchAvailable && arr(ref?.sources).length) {
      err("SOURCES_WITHOUT_RESEARCH", `${path}/sources`, "Source links require research that did not run; they cannot be accepted.");
    }
  });

  const keyBars = arr<KeyBar>(d.key_bars);
  const keyBarAnchors = new Set<string>();
  keyBars.forEach((kb, i) => {
    const path = `/key_bars/${i}/anchors`;
    const anchors = checkAnchors(kb?.anchors, path);
    const key = JSON.stringify(anchors.map((anchor) => [anchor?.line_id, anchor?.start, anchor?.end]));
    if (ctx.requestedScope !== "full_song" && keyBarAnchors.has(key)) {
      err("DUPLICATE_KEY_BAR", path, "A selected expression may only appear once in the key bars.");
    }
    keyBarAnchors.add(key);
  });
  if (ctx.requestedScope === "single_line" && keyBars.length !== 1) {
    err("SINGLE_LINE_KEY_BAR", "/key_bars", "A single-line evaluation requires exactly one key bar.");
  }
  arr<Quotable>(d.quotables).forEach((q, i) => checkAnchors(q?.anchors, `/quotables/${i}/anchors`));

  // Hottest bar: exactly one anchored winner whose rubric totals correctly, or null with a reason.
  if (d.hottest_bar === null) {
    if (!arr(d.limitations).length) err("HOTTEST_BAR_UNEXPLAINED", "/hottest_bar", "A null hottest bar needs a limitation explaining why.");
    else warn("HOTTEST_BAR_NULL", "/hottest_bar", "No hottest bar was selected.");
  } else if (isObj(d.hottest_bar)) {
    const hb = d.hottest_bar;
    checkAnchors(hb.anchors, "/hottest_bar/anchors");
    if (isObj(hb.score_components)) {
      const total = (Object.keys(RUBRIC_MAX) as (keyof ScoreComponents)[]).reduce((n, k) => n + (Number(hb.score_components[k]) || 0), 0);
      if (total !== hb.score) err("RUBRIC_TOTAL", "/hottest_bar/score", `Score ${hb.score} does not equal the rubric total ${total}.`);
    }
    if (!ctx.recordingVerified && hb.score_basis !== "provisional_text_only") {
      err("UNVERIFIED_RECORDING_CLAIM", "/hottest_bar/score_basis", "No recording was analyzed; the score basis is provisional_text_only.");
    }
  }

  const sc = d.source_context;
  if (isObj(sc)) {
    if (!ctx.recordingVerified && sc.source_basis !== "text_only") {
      err("UNVERIFIED_RECORDING_CLAIM", "/source_context/source_basis", "No recording was analyzed; the source basis is text_only.");
    }
    if (sc.scope !== ctx.requestedScope) {
      err("SCOPE_MISMATCH", "/source_context/scope", `Requested scope was ${ctx.requestedScope}.`);
    }
  }

  // Coverage is measured against the locked source, never taken on trust.
  const reviewedIds = arr<string>(d.coverage?.reviewed_line_ids);
  reviewedIds.forEach((id, i) => {
    if (!lines.has(id)) err("COVERAGE_LINE", `/coverage/reviewed_line_ids/${i}`, `Unknown line_id ${id}.`);
  });
  if (isObj(d.coverage)) {
    if (d.coverage.total_line_count !== source.total_line_count) {
      err("COVERAGE_TOTAL", "/coverage/total_line_count", `The locked source has ${source.total_line_count} lines.`);
    }
    if (d.coverage.reviewed_count !== reviewedIds.length) {
      err("COVERAGE_COUNT", "/coverage/reviewed_count", `reviewed_line_ids lists ${reviewedIds.length} lines.`);
    }
  }
  const reviewed = new Set(reviewedIds);
  const missing = allIds.filter((id) => !reviewed.has(id));
  if (missing.length) err("COVERAGE_GAP", "/coverage", `${missing.length} of ${allIds.length} lines were not reviewed.`);

  return result(d, missing);
}

/** Server-owned status: complete only when the model, the schema, and every check agree. */
export function finalizeDiagnostics(d: LyricDiagnostics, validation: DiagnosticsValidation): LyricDiagnostics {
  const missing = new Set(arr<string>(d.missing_required_fields));
  for (const e of validation.errors) {
    const top = e.path.split("/")[1];
    if (top) missing.add(top);
  }
  if (validation.coverage.missing_line_ids.length) missing.add("coverage");
  const complete = d.export_status === "complete" && validation.valid && missing.size === 0;
  return { ...d, export_status: complete ? "complete" : "incomplete", missing_required_fields: [...missing] };
}

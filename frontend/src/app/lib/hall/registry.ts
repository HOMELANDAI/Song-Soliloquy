import { chamberFor, INDUCTION_MINIMUM, RECOGNITION_SCORE, RUBRIC_VERSION } from "./chambers";
import { analysisIdOf, artistOf, canInductFromChecks, eligibilityChecks, exhibitIdFor, scoreOf, slugOf, songTitleOf, sourceRevision } from "./source";
import type { HallRecord, HallReviewEvent, HallStatus, IndependentReview } from "./types";

/** Separate persistent Hall registry — never stored on, or written into, song analyses. */
export const HALL_REGISTRY_KEY = "song-soliloquy.hallRegistry.v1";
const EVENT = "ss:hall-registry";

type KV = Pick<Storage, "getItem" | "setItem">;
const kvOr = (kv?: KV): KV | null => kv ?? (typeof localStorage !== "undefined" ? localStorage : null);
const now = () => new Date().toISOString();
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function readRegistry(kv?: KV): Record<string, HallRecord> {
  try {
    const parsed = JSON.parse(kvOr(kv)?.getItem(HALL_REGISTRY_KEY) ?? "{}");
    return parsed?.version === 1 && parsed.records && typeof parsed.records === "object" ? parsed.records : {};
  } catch {
    return {};
  }
}

export function saveRecord(record: HallRecord, kv?: KV) {
  const all = readRegistry(kv);
  kvOr(kv)?.setItem(HALL_REGISTRY_KEY, JSON.stringify({ version: 1, records: { ...all, [record.exhibit_id]: record } }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

export function subscribeRegistry(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === HALL_REGISTRY_KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

function withEvent(r: HallRecord, by: string, e: Omit<HallReviewEvent, "id" | "at" | "by">): HallRecord {
  const at = now();
  return { ...r, updated_at: at, review_history: [...r.review_history, { id: uid(), at, by, ...e }] };
}

/** Enter an analysis into the curatorial workflow. Idempotent: reimports reuse the same exhibit id. */
export function openRecord(song: any, by: string, existing?: HallRecord): HallRecord {
  if (existing) return existing;
  const score = scoreOf(song) ?? 0;
  const at = now();
  const status: HallStatus = score >= INDUCTION_MINIMUM ? "eligible" : "under-review";
  const base: HallRecord = {
    exhibit_id: exhibitIdFor(song),
    source_analysis_id: analysisIdOf(song),
    canonical_song_slug: slugOf(song),
    source_analysis_revision: sourceRevision(song),
    artist: artistOf(song),
    song: songTitleOf(song),
    project: str(song?.metadata?.project) || undefined,
    release_date: str(song?.metadata?.release_date) || undefined,
    lyric_excerpt: str(song?.hottest_bar?.bar),
    original_score: score,
    approved_score: score,
    scoring_rubric_version: RUBRIC_VERSION,
    chamber: null,
    induction_status: status,
    induction_date: null,
    exhibit_number: null,
    curator_rationale: "",
    review_history: [],
    independent_reviews: [],
    poetic_piction_asset_ids: [],
    created_at: at,
    updated_at: at,
  };
  return withEvent(base, by, { action: "opened", to: status, note: `Entered from analysis ${base.source_analysis_id} (score ${score}).` });
}

const TRANSITIONS: Record<HallStatus, HallStatus[]> = {
  eligible: ["under-review", "deferred", "rejected", "withdrawn"],
  "under-review": ["inducted", "recognized", "deferred", "rejected", "withdrawn"],
  deferred: ["under-review", "rejected", "withdrawn"],
  rejected: ["under-review"],
  withdrawn: ["under-review"],
  inducted: ["withdrawn"],
  recognized: ["under-review", "withdrawn"],
};

export const allowedTransitions = (s: HallStatus) => TRANSITIONS[s];

/** Everything that must be true before a decision is final. */
export function decisionBlockers(r: HallRecord, to: HallStatus, song: any | undefined): string[] {
  const out: string[] = [];
  if (!TRANSITIONS[r.induction_status].includes(to)) out.push(`Cannot move from ${r.induction_status} to ${to}.`);
  if (to !== "inducted" && to !== "recognized") return out;
  if (!song) return [...out, "The source analysis is no longer in the Library."];
  if (sourceRevision(song) !== r.source_analysis_revision) out.push("The source analysis changed since this record was opened. Accept the updated source first.");
  for (const c of eligibilityChecks(song)) if (!c.ok && c.id !== "score") out.push(`${c.label}: ${c.detail}`);
  if (!canInductFromChecks(eligibilityChecks(song).filter((c) => c.id !== "score")) && !out.length) out.push("Source validation failed.");
  const score = r.approved_score ?? 0;
  if (to === "inducted" && score < INDUCTION_MINIMUM) out.push(`Approved score must be at least ${INDUCTION_MINIMUM} for induction.`);
  if (to === "recognized" && Math.floor(score) !== RECOGNITION_SCORE) out.push("Threshold recognition is for an approved score of 96.");
  if (!r.curator_rationale.trim()) out.push("Record a curatorial rationale.");
  if (to === "inducted" && !r.induction_date) out.push("Assign an induction date.");
  if (score >= 99) {
    const ok = r.independent_reviews.some((v) => v.recommendation === "approve" && v.comparativeJustification.trim().length >= 40);
    if (!ok) out.push("Scores of 99 and 100 need an independent review recommending approval, with a documented comparative justification (40+ characters).");
  }
  return out;
}

export function transition(r: HallRecord, to: HallStatus, by: string, note: string, song: any | undefined, all: Record<string, HallRecord>): { ok: true; record: HallRecord } | { ok: false; errors: string[] } {
  const errors = decisionBlockers(r, to, song);
  if (errors.length) return { ok: false, errors };
  let next: HallRecord = { ...r, induction_status: to };
  if (to === "inducted" || to === "recognized") {
    next.chamber = chamberFor(next.approved_score)?.score ?? null;
    if (next.exhibit_number === null) {
      const max = Math.max(0, ...Object.values(all).map((x) => x.exhibit_number ?? 0));
      next.exhibit_number = max + 1;
    }
    if (to === "recognized" && !next.induction_date) next.induction_date = new Date().toISOString().slice(0, 10);
  }
  return { ok: true, record: withEvent(next, by, { action: "status", from: r.induction_status, to, note: note.trim() || undefined }) };
}

export function setRationale(r: HallRecord, text: string, by: string): HallRecord {
  return text === r.curator_rationale ? r : withEvent({ ...r, curator_rationale: text }, by, { action: "rationale", note: text.slice(0, 280) });
}

/** The original analysis score is never changed; a different approved score needs a documented reason. */
export function setApprovedScore(r: HallRecord, score: number, note: string, by: string): { ok: true; record: HallRecord } | { ok: false; errors: string[] } {
  if (r.induction_status === "inducted") return { ok: false, errors: ["Withdraw the exhibit before changing an inducted score."] };
  if (!(score >= 0 && score <= 100)) return { ok: false, errors: ["Score must be between 0 and 100."] };
  if (score !== r.original_score && !note.trim()) return { ok: false, errors: ["Explain why the approved score differs from the original analysis score."] };
  return { ok: true, record: withEvent({ ...r, approved_score: score }, by, { action: "score", from: String(r.approved_score), to: String(score), note: note.trim() || undefined }) };
}

export function setInductionDate(r: HallRecord, date: string, by: string): HallRecord {
  return withEvent({ ...r, induction_date: date || null }, by, { action: "induction-date", from: r.induction_date ?? "", to: date });
}

export function addIndependentReview(r: HallRecord, review: Omit<IndependentReview, "id" | "at">, by: string): HallRecord {
  const full: IndependentReview = { ...review, id: uid(), at: now() };
  return withEvent({ ...r, independent_reviews: [...r.independent_reviews, full] }, by, { action: "independent-review", to: review.recommendation, note: `${review.reviewer}: ${review.comparativeJustification.slice(0, 240)}` });
}

export function setAssets(r: HallRecord, ids: string[], by: string): HallRecord {
  return withEvent({ ...r, poetic_piction_asset_ids: ids }, by, { action: "assets", to: ids.join(", ") || "none" });
}

/** Curator explicitly accepts a changed source; a public exhibit returns to review rather than silently changing. */
export function acceptSourceUpdate(r: HallRecord, song: any, by: string): HallRecord {
  const wasPublic = r.induction_status === "inducted" || r.induction_status === "recognized";
  const next: HallRecord = {
    ...r,
    source_analysis_revision: sourceRevision(song),
    lyric_excerpt: str(song?.hottest_bar?.bar),
    original_score: scoreOf(song) ?? r.original_score,
    artist: artistOf(song) || r.artist,
    song: songTitleOf(song) || r.song,
    induction_status: wasPublic ? "under-review" : r.induction_status,
  };
  return withEvent(next, by, { action: "source-accepted", from: r.source_analysis_revision, to: next.source_analysis_revision, note: wasPublic ? "Exhibit returned to review after a source change." : undefined });
}

export const isSourceChanged = (r: HallRecord, song: any | undefined) => !!song && sourceRevision(song) !== r.source_analysis_revision;

// ── Public statistics (approved records only) ───────────────────────────────

export interface HallStats {
  inducted: number;
  lyricists: number;
  highest: number | null;
  byScore: Record<97 | 98 | 99 | 100, number>;
  latest: HallRecord | null;
}

export const isInducted = (r: HallRecord) => r.induction_status === "inducted";

export function hallStats(records: HallRecord[]): HallStats {
  const inducted = records.filter(isInducted);
  const byScore = { 97: 0, 98: 0, 99: 0, 100: 0 } as HallStats["byScore"];
  for (const r of inducted) if (r.chamber && r.chamber >= 97) byScore[r.chamber as 97 | 98 | 99 | 100]++;
  const latest = [...inducted].sort((a, b) => (b.induction_date ?? "").localeCompare(a.induction_date ?? "") || (b.exhibit_number ?? 0) - (a.exhibit_number ?? 0))[0] ?? null;
  return {
    inducted: inducted.length,
    lyricists: new Set(inducted.map((r) => r.artist.trim().toLowerCase())).size,
    highest: inducted.length ? Math.max(...inducted.map((r) => r.approved_score ?? 0)) : null,
    byScore,
    latest,
  };
}

export const exhibitCode = (r: HallRecord) => (r.exhibit_number ? `HOB-${String(r.exhibit_number).padStart(3, "0")}` : "HOB-—");
export const artistSlug = (artist: string) => artist.normalize("NFKD").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

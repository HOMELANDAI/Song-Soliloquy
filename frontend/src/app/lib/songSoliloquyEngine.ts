// ─────────────────────────────────────────────────────────────────────────────
// Song Soliloquy Supabase Analysis Bridge v1
//
// Figma is the control/interface layer. Supabase is the analysis intelligence
// layer. This module is the ONLY place in the app that knows how to talk to the
// deployed `song-soliloquy-analyze` Edge Function.
//
// It reuses the app's single initialized Supabase client and invokes the
// analysis Edge Function via `supabase.functions.invoke(...)` — the same
// transport the running app uses. It does NOT touch the CRUD backend
// (`make-server-0aa31684`), does NOT hit `/functions/v1/server/…`, and NEVER
// handles OpenAI/service-role secrets. The browser only ever sees the public
// anon key; the Edge Function owns the model key server-side.
// ─────────────────────────────────────────────────────────────────────────────

import { supabase } from "./supabaseClient";

// The analysis engine is a standalone Edge Function, deployed separately from
// the CRUD server. It is invoked by name — never via a manual URL, `/server/…`,
// or `/make-server-0aa31684`.
const ENGINE_FUNCTION = "song-soliloquy-analyze";

/** True when `version` ("song-soliloquy-engine/X.Y.Z") is the same engine at `minimum` or newer. */
export function engineVersionAtLeast(version: string | null | undefined, minimum: string): boolean {
  const parse = (v: string) => {
    const m = /^(.+)\/(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
    return m ? { name: m[1], parts: [Number(m[2]), Number(m[3]), Number(m[4])] } : null;
  };
  const have = version ? parse(version) : null;
  const need = parse(minimum);
  if (!have || !need || have.name !== need.name) return false;
  for (let i = 0; i < 3; i++) {
    if (have.parts[i] !== need.parts[i]) return have.parts[i] > need.parts[i];
  }
  return true;
}

// ── Types ────────────────────────────────────────────────────────────────────

export type AnalysisMode = "health" | "full" | "complete" | "validate";

export interface EngineCapabilities {
  ok: boolean;
  engine_version: string;
  schema_version: string;
  model: string | null;
  openai_configured: boolean;
  language_audit: boolean;
  enforced_detection: string[];
  modes: string[];
  /** v1.1.1+: FULL/COMPLETE run as async OpenAI background jobs (poll via mode:"status"). */
  async_background?: boolean;
  /** v1.2.0+: analysis guidance loaded into the engine's system prompt (Deep Dive V2.0). */
  analysis_guidance?: AnalysisGuidance;
}

export interface AnalysisGuidance {
  name: string;
  version: string;
  sha256: string;
  bytes?: number;
  profile?: string;
  applied_to?: string[];
}

export interface ValidationIssue {
  code: string;
  path: string;
  message: string;
}

export interface ValidationCounts {
  lyric_sections: number;
  lyric_lines: number;
  bar_analysis: number;
  wordplay_bars: number;
  key_bars: number;
  figurative_language: number;
  entendres: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  counts: ValidationCounts;
}

export interface LanguageAudit {
  figurative_language_detected: number;
  wordplay_bars_detected: number;
  entendres_detected: number;
}

export interface AnalysisResponse {
  ok: boolean;
  mode: "full" | "complete" | "validate";
  engine_version: string;
  model: string | null;
  // Canonical Song Soliloquy v1.1 analysis object — the source of truth.
  song: any;
  validation: ValidationResult;
  language_audit?: LanguageAudit;
  /** v1.2.0+: guidance version/hash that produced this analysis. */
  analysis_guidance?: Pick<AnalysisGuidance, "version" | "sha256">;
  error?: string;
}

// ── Structured failure surface ────────────────────────────────────────────────

export interface EngineErrorDetail {
  mode: string;
  status?: number;
  engineVersion?: string;
  model?: string | null;
  /** The exact (sanitized) error string returned by the Edge Function. */
  backendError: string;
  /** Sanitized response body for the collapsible technical-details view. */
  rawBody?: string;
}

/**
 * Thrown when the engine invocation cannot yield a usable canonical `song`
 * (transport failure, HTTP 4xx/5xx, empty/no-song body). Callers must treat
 * this as a hard failure: never manufacture, save, or navigate to a song.
 */
export class EngineInvocationError extends Error {
  readonly detail: EngineErrorDetail;
  constructor(detail: EngineErrorDetail) {
    super(
      `Song Soliloquy engine failed for mode "${detail.mode}"${
        detail.status ? ` (HTTP ${detail.status})` : ""
      }: ${detail.backendError}`
    );
    this.name = "EngineInvocationError";
    this.detail = detail;
  }
}

/** Redact secrets before any response body is shown to the operator. */
export function sanitizeBody(text: string): string {
  if (!text) return "";
  const MAX = 4000;
  const clipped = text.length > MAX ? `${text.slice(0, MAX)}\n…[truncated]` : text;
  return clipped
    .replace(/sk-[A-Za-z0-9_\-]{12,}/g, "sk-***REDACTED***")
    .replace(/eyJ[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+/g, "***REDACTED_JWT***")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, "$1***REDACTED***")
    .replace(
      /("?(?:authorization|apikey|api[_-]?key|openai[_-]?api[_-]?key|service[_-]?role[_-]?key|supabase[_-]?service[_-]?role[_-]?key|secret)"?\s*[:=]\s*"?)[^"\s,}]+/gi,
      "$1***REDACTED***"
    );
}

// ── Low-level invocation ──────────────────────────────────────────────────────

/**
 * The single low-level transport helper. Everything else in this module goes
 * through here. Uses the existing public Supabase connection.
 *
 * INVARIANT: for analysis modes a resolved value ALWAYS contains a canonical
 * `song`. Any outcome that cannot produce one — transport failure, HTTP
 * 4xx/5xx, a 2xx body with no song — throws an {@link EngineInvocationError}.
 * (`health` returns capabilities and is exempt.)
 */
async function invokeSongSoliloquyEngine(body: Record<string, unknown>): Promise<any> {
  const mode = String(body.mode ?? "");
  // No manual Origin header, no credentials:"include", no proxy - the Supabase
  // client handles transport, auth, and CORS against the connected project.
  let data: any;
  let error: any;

  try {
    const result = await supabase.functions.invoke(ENGINE_FUNCTION, {
      body,
    });
    data = result.data;
    error = result.error;
  } catch (cause) {
    const message =
      cause instanceof Error && cause.message.trim().length > 0
        ? cause.message.trim()
        : cause == null
          ? "Unknown browser transport error"
          : String(cause);
    let rawBody = "";
    try {
      rawBody = JSON.stringify(
        {
          kind: "transport_exception",
          name: cause instanceof Error ? cause.name : typeof cause,
          message,
        },
        null,
        2
      );
    } catch {
      rawBody = message;
    }

    throw new EngineInvocationError({
      mode,
      backendError:
        `The browser did not receive an HTTP response from Supabase: ${message}. ` +
        "No analysis job ID was returned; retry remains manual to prevent accidental duplicate charges.",
      rawBody: sanitizeBody(rawBody),
    });
  }

  if (error) {
    // On a non-2xx, supabase-js throws a FunctionsHttpError whose `context` is
    // the raw Response. The generic "non-2xx status code" message hides the
    // function's real error, so read the body to surface it (never keys).
    const ctx = (error as any)?.context;
    let status: number | undefined;
    let rawBody = "";
    let parsed: any = null;
    let backendError = (error as any)?.message ?? String(error);
    let engineVersion: string | undefined;
    let model: string | null | undefined;

    if (ctx && typeof ctx.text === "function") {
      status = ctx.status;
      rawBody = await ctx.text().catch(() => "");
      if (rawBody) {
        try {
          parsed = JSON.parse(rawBody);
          backendError = parsed.error ?? parsed.message ?? backendError;
          engineVersion = parsed.engine_version;
          model = parsed.model;
        } catch {
          backendError = rawBody;
        }
      }
    }

    // Only hand a payload back if it carries an ACTUAL canonical song (state B:
    // song present, validation incomplete). A body with just an `ok` flag but no
    // song is a failure — never coerce it into a fake successful analysis.
    if (parsed && typeof parsed === "object" && parsed.song) {
      return parsed;
    }

    throw new EngineInvocationError({
      mode,
      status,
      engineVersion,
      model,
      backendError,
      rawBody: sanitizeBody(rawBody),
    });
  }

  if (!data) {
    throw new EngineInvocationError({
      mode,
      backendError: "Song Soliloquy engine returned no data.",
    });
  }

  // Async background job accepted / still running (HTTP 202-style payload). This
  // is NOT a failure — the caller polls via mode:"status" until a song exists.
  if (mode !== "health" && !data.song && data.pending === true) {
    return data;
  }

  // A 2xx with no song is still a failure for analysis modes. Never manufacture
  // an empty song. (`health` returns capabilities, not a song, so it is exempt.)
  if (mode !== "health" && !data.song) {
    let rawBody = "";
    try {
      rawBody = JSON.stringify(data, null, 2);
    } catch {
      rawBody = "";
    }
    throw new EngineInvocationError({
      mode,
      engineVersion: data.engine_version,
      model: data.model,
      backendError:
        data.error ?? "The analysis response contained no song (nothing to save).",
      rawBody: sanitizeBody(rawBody),
    });
  }

  return data;
}

// ── Capability discovery ────────────────────────────────────────────────────

export async function getEngineCapabilities(): Promise<EngineCapabilities> {
  const data = await invokeSongSoliloquyEngine({ mode: "health" });
  return data as EngineCapabilities;
}

// ── Analysis actions ──────────────────────────────────────────────────────────

/** Per-stage status of the two background passes, surfaced to the UI. */
export interface AnalysisProgress {
  pending: boolean;
  /** OpenAI response status for the general/full pass (queued | in_progress | completed | …). */
  general: string;
  /** OpenAI response status for the language-audit pass. */
  languageAudit: string;
  elapsedMs: number;
}

/** Cooperative cancel token — set `.cancelled = true` to stop client polling. */
export interface CancelToken {
  cancelled: boolean;
}

export interface AnalyzeInput {
  metadata: Record<string, unknown>;
  lyrics: string;
  /** Called on each poll tick while the background job runs. */
  onProgress?: (p: AnalysisProgress) => void;
  /** Set `.cancelled = true` to stop polling (does not cancel the OpenAI job). */
  signal?: CancelToken;
}

export interface ExistingAnalysisInput {
  existingAnalysis: Record<string, unknown>;
  lyrics: string;
  onProgress?: (p: AnalysisProgress) => void;
  signal?: CancelToken;
}

// Client polling cadence and window. The window stays below the temporary
// background-response lifetime (store:false) so we never poll a dead job.
const POLL_INTERVAL_MS = 2000;
const POLL_WINDOW_MS = 9 * 60 * 1000; // 9 minutes
const MAX_CONSECUTIVE_STATUS_RETRIES = 3;
const RETRYABLE_STATUS_CODES = new Set([408, 425, 429, 500, 502, 503, 504]);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function isRetryableStatusPollError(error: unknown): error is EngineInvocationError {
  if (!(error instanceof EngineInvocationError)) return false;
  const status = error.detail.status;
  return status == null || RETRYABLE_STATUS_CODES.has(status);
}

/**
 * Drive a background job to completion via mode:"status" polling. Each tick is
 * a short GET-status round-trip on the backend — this client NEVER waits inside
 * a single request and NEVER starts a new model generation while polling.
 */
async function pollBackgroundJob(
  analysisMode: "full" | "complete",
  job: { general_response_id?: string; language_audit_response_id?: string },
  source: {
    metadata?: Record<string, unknown>;
    lyrics: string;
    existingAnalysis?: Record<string, unknown>;
  },
  opts: { onProgress?: (p: AnalysisProgress) => void; signal?: CancelToken },
  startedAt: number
): Promise<AnalysisResponse> {
  let consecutiveStatusFailures = 0;

  while (true) {
    if (opts.signal?.cancelled) {
      throw new EngineInvocationError({
        mode: analysisMode,
        backendError: "Analysis cancelled. Your inputs were preserved; nothing was saved.",
      });
    }
    if (Date.now() - startedAt > POLL_WINDOW_MS) {
      throw new EngineInvocationError({
        mode: analysisMode,
        backendError:
          "Analysis polling window expired (9 min) before the engine finished. Your inputs were preserved — retry to start a new analysis.",
      });
    }

    await sleep(POLL_INTERVAL_MS);

    // Status requests only retrieve the existing response IDs. Retrying them
    // cannot start another model generation or create another analysis charge.
    let res: any;
    try {
      res = await invokeSongSoliloquyEngine({
        mode: "status",
        analysis_mode: analysisMode,
        general_response_id: job.general_response_id,
        language_audit_response_id: job.language_audit_response_id,
        metadata: source.metadata,
        lyrics: source.lyrics,
        ...(source.existingAnalysis ? { existing_analysis: source.existingAnalysis } : {}),
      });
      consecutiveStatusFailures = 0;
    } catch (cause) {
      if (
        !isRetryableStatusPollError(cause) ||
        consecutiveStatusFailures >= MAX_CONSECUTIVE_STATUS_RETRIES
      ) {
        throw cause;
      }

      consecutiveStatusFailures += 1;
      opts.onProgress?.({
        pending: true,
        general: `status retry ${consecutiveStatusFailures}/${MAX_CONSECUTIVE_STATUS_RETRIES}`,
        languageAudit: "job preserved",
        elapsedMs: Date.now() - startedAt,
      });
      continue;
    }

    opts.onProgress?.({
      pending: Boolean(res?.pending),
      general: res?.stages?.general_analysis ?? "in_progress",
      languageAudit: res?.stages?.language_audit ?? "in_progress",
      elapsedMs: Date.now() - startedAt,
    });

    if (res?.song) return res as AnalysisResponse;
    // Otherwise pending:true → keep polling.
  }
}

/**
 * Full analysis of a brand-new song. Forward-compatible with both the legacy
 * synchronous backend (200 + song) and the async backend (202 + pending job).
 */
export async function analyzeSong(input: AnalyzeInput): Promise<AnalysisResponse> {
  const startedAt = Date.now();
  const initial = (await invokeSongSoliloquyEngine({
    mode: "full",
    metadata: input.metadata,
    lyrics: input.lyrics,
  })) as any;

  if (initial?.song) return initial as AnalysisResponse; // legacy synchronous path
  if (initial?.pending && initial?.job) {
    return pollBackgroundJob(
      "full",
      initial.job,
      { metadata: input.metadata, lyrics: input.lyrics },
      { onProgress: input.onProgress, signal: input.signal },
      startedAt
    );
  }
  throw new EngineInvocationError({
    mode: "full",
    backendError: "The engine accepted the request but returned neither a song nor a job.",
  });
}

/**
 * Complete a partial breakdown. The BACKEND owns preserve-first behavior — the
 * frontend must not reconstruct or regenerate existing analysis itself.
 */
export async function completeBreakdown(
  input: ExistingAnalysisInput
): Promise<AnalysisResponse> {
  const startedAt = Date.now();
  const initial = (await invokeSongSoliloquyEngine({
    mode: "complete",
    existing_analysis: input.existingAnalysis,
    lyrics: input.lyrics,
  })) as any;

  if (initial?.song) return initial as AnalysisResponse; // legacy synchronous path
  if (initial?.pending && initial?.job) {
    return pollBackgroundJob(
      "complete",
      initial.job,
      { existingAnalysis: input.existingAnalysis, lyrics: input.lyrics },
      { onProgress: input.onProgress, signal: input.signal },
      startedAt
    );
  }
  throw new EngineInvocationError({
    mode: "complete",
    backendError: "The engine accepted the request but returned neither a song nor a job.",
  });
}

/** Validate a complete breakdown. Never requests new creative analysis. */
export async function validateBreakdown(
  input: ExistingAnalysisInput
): Promise<AnalysisResponse> {
  return (await invokeSongSoliloquyEngine({
    mode: "validate",
    existing_analysis: input.existingAnalysis,
    lyrics: input.lyrics,
  })) as AnalysisResponse;
}

// ── Analysis-record heuristics ─────────────────────────────────────────────────

// Fields whose presence means a record carries meaningful existing analysis.
const MEANINGFUL_ANALYSIS_FIELDS = [
  "song_context",
  "bar_analysis",
  "key_bars",
  "hottest_bar",
  "raw_notes",
  "figurative_language",
  "entendres",
  "notebooklm_source_pack",
  "notebooklm_questions",
  "youtube_ready_angle",
  "seo",
  "similar_songs",
] as const;

function isPopulated(value: unknown): boolean {
  if (value == null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "string") return value.trim().length > 0;
  if (typeof value === "object") return Object.keys(value as object).length > 0;
  return Boolean(value);
}

export function hasMeaningfulAnalysis(record: Record<string, unknown> | null | undefined): boolean {
  if (!record) return false;
  return MEANINGFUL_ANALYSIS_FIELDS.some((field) => isPopulated(record[field]));
}

function hasLyrics(record: Record<string, unknown> | null | undefined): boolean {
  if (!record) return false;
  const lyrics = (record as any).lyrics;
  if (typeof lyrics === "string") return lyrics.trim().length > 0;
  // structured lyric_sections form
  const sections = (record as any).lyric_sections;
  return Array.isArray(sections) && sections.length > 0;
}

/**
 * Automatic mode selection so callers don't have to reason about backend modes.
 * See spec §9.
 */
export function determineAnalysisMode(
  record: Record<string, unknown> | null | undefined
): Exclude<AnalysisMode, "health"> {
  const lyricsPresent = hasLyrics(record);
  const analysisPresent = hasMeaningfulAnalysis(record);
  const exportStatus = (record as any)?.export_status;

  // Completed + lyrics → validation only, never re-run creative analysis.
  if (exportStatus === "complete" && lyricsPresent) return "validate";

  // Meaningful existing analysis → complete missing pieces / re-anchor.
  if (analysisPresent) return "complete";

  // No meaningful analysis but lyrics exist → full analysis.
  if (lyricsPresent) return "full";

  // Default: treat as new-song full analysis once lyrics are supplied.
  return "full";
}

// ── Public bridge surface ──────────────────────────────────────────────────────
// The rest of the app should import this object and never touch the Edge
// Function implementation details directly.

export const songSoliloquyEngine = {
  getCapabilities: getEngineCapabilities,
  analyze: analyzeSong,
  complete: completeBreakdown,
  validate: validateBreakdown,
  determineMode: determineAnalysisMode,
  hasMeaningfulAnalysis,
};

export type SongSoliloquyEngine = typeof songSoliloquyEngine;

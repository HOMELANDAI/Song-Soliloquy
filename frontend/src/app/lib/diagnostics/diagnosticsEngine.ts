// Analyze Lyrics bridge: starts a Mode B diagnostics job on the
// song-soliloquy-analyze Edge Function and polls it to completion. Separate
// from the v1.1 song importer (spec §11.4) — it never produces or saves a song.
import { supabase } from "../supabaseClient";
import { EngineInvocationError, sanitizeBody, type CancelToken } from "../songSoliloquyEngine";
import type { DiagnosticsInput, DiagnosticsRun, LockedSource } from "./types";

const ENGINE_FUNCTION = "song-soliloquy-analyze";
const POLL_INTERVAL_MS = 3000;
const POLL_WINDOW_MS = 20 * 60 * 1000;
const MAX_STATUS_RETRIES = 3;
const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

export interface DiagnosticsProgress {
  /** OpenAI job status (queued | in_progress) or a retry note. */
  stage: string;
  elapsedMs: number;
  /** Locked source as returned by the server (line IDs), available from the first response. */
  source: LockedSource | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function invoke(body: Record<string, unknown>): Promise<any> {
  const mode = String(body.mode ?? "");
  let data: any;
  let error: any;
  try {
    ({ data, error } = await supabase.functions.invoke(ENGINE_FUNCTION, { body }));
  } catch (cause) {
    const message = cause instanceof Error && cause.message ? cause.message : String(cause);
    throw new EngineInvocationError({ mode, backendError: `The browser did not receive a response from Supabase: ${message}` });
  }
  if (error) {
    const ctx = error?.context;
    let status: number | undefined;
    let rawBody = "";
    let backendError: string = error?.message ?? String(error);
    if (ctx && typeof ctx.text === "function") {
      status = ctx.status;
      rawBody = await ctx.text().catch(() => "");
      try {
        const parsed = JSON.parse(rawBody);
        backendError = parsed.error ?? parsed.message ?? backendError;
      } catch {
        if (rawBody) backendError = rawBody;
      }
    }
    throw new EngineInvocationError({ mode, status, backendError: sanitizeBody(backendError), rawBody: sanitizeBody(rawBody) });
  }
  if (!data) throw new EngineInvocationError({ mode, backendError: "The engine returned no data." });
  return data;
}

/**
 * Run one Analyze Lyrics job. Status polls only retrieve the existing job, so
 * retrying them can never start a second (billed) generation. Cancelling stops
 * polling; the job itself may still finish on the server.
 */
export async function runLyricDiagnostics(
  input: DiagnosticsInput,
  opts: { onProgress?: (p: DiagnosticsProgress) => void; signal?: CancelToken } = {},
): Promise<DiagnosticsRun> {
  const startedAt = Date.now();
  const payload = { lyrics: input.lyrics, metadata: input.metadata, scope: input.scope };
  const first = await invoke({ mode: "diagnostics", ...payload });
  const job = first?.job;
  if (!job?.diagnostics_response_id) {
    throw new EngineInvocationError({
      mode: "diagnostics",
      backendError: first?.error ?? "The engine accepted the request but returned no job.",
    });
  }
  let source: LockedSource | null = first.source ?? null;
  opts.onProgress?.({ stage: first.stage ?? "queued", elapsedMs: 0, source });

  let failures = 0;
  while (true) {
    if (opts.signal?.cancelled) {
      throw new EngineInvocationError({
        mode: "diagnostics_status",
        backendError: "Analysis cancelled. The engine may still finish this job server-side; nothing was saved.",
      });
    }
    if (Date.now() - startedAt > POLL_WINDOW_MS) {
      throw new EngineInvocationError({
        mode: "diagnostics_status",
        backendError: "The 20-minute polling window ended before the engine finished. Your lyrics are still in the form — run it again.",
      });
    }
    await sleep(POLL_INTERVAL_MS);

    let res: any;
    try {
      res = await invoke({ mode: "diagnostics_status", job, ...payload });
      failures = 0;
    } catch (cause) {
      const status = cause instanceof EngineInvocationError ? cause.detail.status : undefined;
      const retryable = cause instanceof EngineInvocationError && (status == null || RETRYABLE_STATUS.has(status));
      if (!retryable || failures >= MAX_STATUS_RETRIES) throw cause;
      failures += 1;
      opts.onProgress?.({ stage: `status retry ${failures}/${MAX_STATUS_RETRIES}`, elapsedMs: Date.now() - startedAt, source });
      continue;
    }

    source = res?.source ?? source;
    if (res?.diagnostics && res?.source && res?.validation) {
      return {
        source: res.source,
        diagnostics: res.diagnostics,
        validation: res.validation,
        engine_version: res.engine_version,
        diagnostics_engine_version: res.diagnostics_engine_version,
        schema_version: res.schema_version,
        model: res.model ?? null,
        completed_at: new Date().toISOString(),
        evaluated_performer: res.evaluated_performer ?? null,
      };
    }
    opts.onProgress?.({ stage: res?.stage ?? "in_progress", elapsedMs: Date.now() - startedAt, source });
  }
}

/** True when the deployed engine advertises Analyze Lyrics (engine 1.3.0+). */
export function engineSupportsDiagnostics(modes: string[] | undefined | null): boolean {
  return !!modes?.includes("diagnostics") && modes.includes("diagnostics_status");
}

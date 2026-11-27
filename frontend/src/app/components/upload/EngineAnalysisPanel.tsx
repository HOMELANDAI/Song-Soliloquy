import { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Save,
  Eye,
} from "lucide-react";
import { Button } from "../ui/button";
import { cn } from "../ui/utils";
import {
  songSoliloquyEngine,
  EngineInvocationError,
  type AnalysisResponse,
  type AnalysisProgress,
  type CancelToken,
  type EngineErrorDetail,
  type ValidationIssue,
  engineVersionAtLeast,
} from "../../lib/songSoliloquyEngine";
import { useEngine } from "../../store/EngineStore";

// ─────────────────────────────────────────────────────────────────────────────
// EngineAnalysisPanel — wires the private import/editor workflow to the deployed
// Supabase analysis engine via the existing bridge (src/app/lib/songSoliloquyEngine.ts).
//
//   ANALYZE SONG      → songSoliloquyEngine.analyze()   (mode "full")
//   COMPLETE BREAKDOWN→ songSoliloquyEngine.complete()  (mode "complete")
//   VALIDATE BREAKDOWN→ songSoliloquyEngine.validate()  (mode "validate")
//
// For a NEW song (record === null) the operation is definitively "full" — engine
// health / determineMode() never block that explicit action. On failure, nothing
// the user provided (lyrics / metadata / imported JSON) is discarded.
// ─────────────────────────────────────────────────────────────────────────────

type Mode = "full" | "complete" | "validate";

interface Props {
  /** Existing canonical analysis / imported JSON. Null ⇒ new-song entry form. */
  record?: Record<string, any> | null;
  /** Preselect lyrics (e.g. stringified from an imported record). */
  initialLyrics?: string;
  /**
   * Persist the returned canonical song as a DRAFT using the app's own save
   * mechanism. Never auto-publishes.
   */
  onSaveDraft: (canonicalSong: Record<string, any>, response: AnalysisResponse) => void;
  /** Optional: open the returned canonical song for review before saving. */
  onReview?: (canonicalSong: Record<string, any>, response: AnalysisResponse) => void;
}

const STAGE_LABELS = [
  "Parsing lyrics",
  "Analyzing bars",
  "Detecting metaphors",
  "Detecting wordplay",
  "Detecting entendres",
  "Selecting key bars",
  "Selecting hottest bar",
  "Building NotebookLM material",
  "Building YouTube angle",
  "Validating JSON",
];

const MODE_LABEL: Record<Mode, string> = {
  full: "Analyze Song",
  complete: "Complete Breakdown",
  validate: "Validate Breakdown",
};

// The ordered submit-trace stages (§1). Rendered live under the Analyze button
// so we can see EXACTLY where the click path stops before reaching the bridge.
const TRACE_STAGES = [
  "button-click",
  "form-valid",
  "capabilities-advisory",
  "mode-full",
  "invoke-start",
  "invoke-returned",
] as const;
type TraceStage = (typeof TRACE_STAGES)[number];

function lyricsToText(record?: Record<string, any> | null): string {
  if (!record) return "";
  if (typeof record.lyrics === "string") return record.lyrics;
  const sections = record.lyrics ?? record.lyric_sections;
  if (!Array.isArray(sections)) return "";
  return sections
    .map((s: any) => {
      const head = s.section ? `[${s.section}]` : "";
      const lines = (s.lines ?? [])
        .map((l: any) => (typeof l === "string" ? l : l.text))
        .join("\n");
      return `${head}\n${lines}`.trim();
    })
    .join("\n\n");
}

export function EngineAnalysisPanel({ record, initialLyrics, onSaveDraft, onReview }: Props) {
  const engine = useEngine();
  const isNewSong = !record;

  const [lyrics, setLyrics] = useState(initialLyrics ?? lyricsToText(record));
  // Dedicated new-song input state — same proven direct-string pattern as
  // `lyrics`. Lazy init so an engine/status re-render never re-seeds from props.
  const [artistInput, setArtistInput] = useState(() => record?.metadata?.artist ?? "");
  const [songInput, setSongInput] = useState(() => record?.metadata?.song ?? "");
  // Remaining optional metadata fields (spec §12).
  const [meta, setMeta] = useState({
    featured_artists: "",
    producer: "",
    project: "",
    release_date: "",
    bpm: "",
  });

  const [running, setRunning] = useState(false);
  const [response, setResponse] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Local form-validation error — inline near the form, NEVER the failure panel.
  const [localError, setLocalError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<EngineErrorDetail | null>(null);
  const [canonical, setCanonical] = useState<Record<string, any> | null>(null);
  // Visible invocation diagnostic (§5): IDLE → SUBMITTING → RESPONDED / ERROR.
  const [engineStatus, setEngineStatus] =
    useState<"idle" | "submitting" | "responded" | "error">("idle");
  // Ordered submit trace (§1, §7).
  const [submitTrace, setSubmitTrace] = useState<string[]>([]);
  // Async background-job progress (§9). Null unless a background job is running.
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  // Cooperative cancel token for the in-flight poll loop (§9, §10).
  const cancelRef = useRef<CancelToken>({ cancelled: false });

  // Discover capabilities once when the workflow opens. Advisory only — it never
  // gates the Analyze click (that must always attempt the invocation).
  useEffect(() => {
    void engine.ensureCapabilities().catch(() => {});
  }, [engine.ensureCapabilities]);

  // Auto-select the operation for EXISTING records. A new song is always "full".
  const mode: Mode = useMemo(() => {
    if (isNewSong) return "full";
    return songSoliloquyEngine.determineMode({
      ...record,
      lyrics, // string authority so lyric presence is detected correctly
    }) as Mode;
  }, [isNewSong, record, lyrics]);

  // §3: for the explicit New Song action the mode is definitively "full".
  const effectiveMode: Mode = isNewSong ? "full" : mode;

  const run = async () => {
    const trace: string[] = [];
    const mark = (stage: TraceStage) => {
      trace.push(stage);
      setSubmitTrace([...trace]);
    };

    // Stage 1 — the handler actually fired.
    mark("button-click");
    setError(null);
    setErrorDetail(null);
    setLocalError(null);
    setResponse(null);
    setCanonical(null);
    setProgress(null);
    cancelRef.current = { cancelled: false };

    // Normalize the visible input values ONCE, then validate THESE variables.
    const artist = artistInput.trim();
    const song = songInput.trim();

    // §4/§6: local validation → inline message only. It must NOT touch engine
    // status, `error`, or `errorDetail` (no request was attempted, so the engine
    // remains ready). The trace correctly stops before "form-valid".
    if (isNewSong && !artist) {
      setLocalError("Artist is required.");
      return;
    }
    if (isNewSong && !song) {
      setLocalError("Song title is required.");
      return;
    }
    if (effectiveMode !== "validate" && lyrics.trim().length === 0) {
      setLocalError("Lyrics are required.");
      return;
    }
    mark("form-valid");

    setRunning(true);
    setEngineStatus("submitting");

    try {
      // Health discovery already starts on mount and is advisory. Keep it out of
      // the user action's critical path so the full request leaves immediately.
      mark("capabilities-advisory");

      // §3: normalize form fields → canonical metadata names the bridge expects.
      const metadata = isNewSong
        ? {
            featured_artists: meta.featured_artists
              ? meta.featured_artists.split(",").map((s) => s.trim()).filter(Boolean)
              : [],
            producer: meta.producer.trim(),
            project: meta.project.trim(),
            release_date: meta.release_date.trim(),
            bpm: meta.bpm.trim(),
            // Canonical identity fields come from the exact validated inputs.
            artist,
            song,
            title: song,
          }
        : (record!.metadata ?? {});

      mark(effectiveMode === "full" ? "mode-full" : (`mode-${effectiveMode}` as any));

      // §6: log immediately before the invocation.
      console.info("[Song Soliloquy] analyze:start", {
        mode: effectiveMode,
        hasArtist: Boolean((metadata as any).artist),
        hasSong: Boolean((metadata as any).song || (metadata as any).title),
        lyricLength: typeof lyrics === "string" ? lyrics.length : 0,
      });

      mark("invoke-start");

      let res: AnalysisResponse;
      if (effectiveMode === "full") {
        // §6: the EXISTING bridge call — routes to song-soliloquy-analyze.
        // onProgress/signal drive the async background-job polling UI (§8–10).
        res = await songSoliloquyEngine.analyze({
          metadata,
          lyrics,
          onProgress: setProgress,
          signal: cancelRef.current,
        });
      } else if (effectiveMode === "complete") {
        res = await songSoliloquyEngine.complete({
          existingAnalysis: record!,
          lyrics,
          onProgress: setProgress,
          signal: cancelRef.current,
        });
      } else {
        res = await songSoliloquyEngine.validate({ existingAnalysis: record!, lyrics });
      }

      mark("invoke-returned");

      // §7: log immediately after the call resolves.
      console.info("[Song Soliloquy] analyze:response", {
        ok: res?.ok,
        hasSong: Boolean(res?.song),
        mode: res?.mode,
        engineVersion: res?.engine_version,
      });

      // No song ⇒ hard failure. Never build/save/navigate an empty song.
      if (!res?.song) {
        throw new EngineInvocationError({
          mode: effectiveMode,
          backendError: "The analysis response contained no song. Nothing was saved.",
        });
      }

      setResponse(res);
      setEngineStatus("responded");

      // response.song is canonical. Preserve app-level identifiers only.
      const canonicalSong = {
        ...res.song,
        id: record?.id ?? res.song?.id,
        publication_status: record?.publication_status ?? "draft",
        uploaded_at: record?.uploaded_at ?? new Date().toISOString(),
      };
      setCanonical(canonicalSong);
    } catch (err) {
      // §8: log the raw error; keep lyrics/metadata intact — nothing is saved.
      console.error("[Song Soliloquy] analyze:error", err);
      setEngineStatus("error");
      if (err instanceof EngineInvocationError) {
        setErrorDetail(err.detail);
        setError(err.detail.backendError);
      } else {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      setRunning(false);
    }
  };

  // Never persist a draft that has no engine-produced song.
  const saveDraft = () => {
    if (!canonical || !response?.song) {
      setError(
        "Cannot save engine analysis draft because the analysis response contains no song."
      );
      return;
    }
    onSaveDraft(canonical, response);
  };

  return (
    <PanelShell mode={effectiveMode}>
      {/* Advisory engine health — never blocks the Analyze invocation (§5). */}
      {engine.status === "unavailable" && (
        <Banner tone="error">
          Song Soliloquy engine health check failed. You can still attempt an analysis.
          <button onClick={() => engine.refresh()} className="ml-2 underline">
            Re-check
          </button>
        </Banner>
      )}
      {engine.status === "misconfigured" && (
        <Banner tone="warn">
          Engine connected, but the health check reports AI analysis may not be configured.
          Attempting analysis anyway will surface the exact backend error if it fails.
        </Banner>
      )}

      {/* New-song metadata form (§12) */}
      {isNewSong && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Artist *" value={artistInput} onChange={setArtistInput} />
          <Field label="Song *" value={songInput} onChange={setSongInput} />
          <Field label="Featured artists (comma-sep)" value={meta.featured_artists} onChange={(v) => setMeta((prev) => ({ ...prev, featured_artists: v }))} />
          <Field label="Producer" value={meta.producer} onChange={(v) => setMeta((prev) => ({ ...prev, producer: v }))} />
          <Field label="Project / Album" value={meta.project} onChange={(v) => setMeta((prev) => ({ ...prev, project: v }))} />
          <Field label="Release date" value={meta.release_date} onChange={(v) => setMeta((prev) => ({ ...prev, release_date: v }))} />
          <Field label="BPM" value={meta.bpm} onChange={(v) => setMeta((prev) => ({ ...prev, bpm: v }))} />
        </div>
      )}

      {/* Lyrics (authoritative source). Validate can run without new lyrics. */}
      <div>
        <p className="mb-1.5 font-mono-meta text-[11px] uppercase tracking-wider text-gold">
          Lyrics {effectiveMode === "validate" ? "(optional for validation)" : "*"}
        </p>
        <textarea
          value={lyrics}
          onChange={(e) => setLyrics(e.target.value)}
          placeholder={"[Verse 1]\nFirst line.\nSecond line.\n\n[Chorus]\nHook line."}
          className="h-44 w-full resize-y rounded-xl border border-white/10 bg-black/40 p-3 font-mono-meta text-[12px] leading-relaxed text-offwhite placeholder:text-smoke/30 focus:border-gold/40 focus:outline-none"
        />
      </div>

      {/* Capability display (§13) */}
      {engine.supportsLanguageAudit && (
        <p className="font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">
          Engine language audit: Metaphor &amp; Figurative · Wordplay · Double / Triple Entendres
        </p>
      )}

      {/* Running. For the async background flow (§9) we surface real per-stage
          OpenAI status + elapsed time + a Cancel that stops client polling
          without discarding the user's inputs. */}
      {running && (
        <div className="rounded-xl border border-gold/20 bg-gold/[0.04] p-4">
          <div className="flex items-center gap-2 text-gold">
            <Loader2 className="size-4 animate-spin" />
            <span className="font-display text-lg">
              {progress ? "Analysis in progress…" : "Song Soliloquy analysis…"}
            </span>
          </div>

          {progress ? (
            <>
              <dl className="mt-3 grid grid-cols-[150px_1fr] gap-x-4 gap-y-1 font-mono-meta text-[11px]">
                <dt className="text-smoke/50 uppercase tracking-wider">General analysis</dt>
                <dd className="text-parchment">{progress.general}</dd>
                <dt className="text-smoke/50 uppercase tracking-wider">Language audit</dt>
                <dd className="text-parchment">{progress.languageAudit}</dd>
                <dt className="text-smoke/50 uppercase tracking-wider">Elapsed</dt>
                <dd className="text-parchment">{Math.floor(progress.elapsedMs / 1000)}s</dd>
              </dl>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current.cancelled = true;
                }}
                className="mt-3 font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60 underline hover:text-smoke"
              >
                Cancel polling (keeps your inputs)
              </button>
            </>
          ) : (
            <p className="mt-2 font-mono-meta text-[10px] leading-relaxed text-smoke/60">
              {STAGE_LABELS.join(" · ")}
            </p>
          )}
        </div>
      )}

      {/* Failure panel — no song produced; nothing was saved. */}
      {error && !running && (
        <FailurePanel mode={effectiveMode} message={error} detail={errorDetail} onRetry={run} />
      )}

      {/* Result summary */}
      {response && canonical && !running && (
        <ResultSummary response={response} canonical={canonical} />
      )}

      {/* Local form-validation message (§6) — inline, near the form. This is NOT
          an engine failure: the engine stays ready and no request was attempted,
          so the red failure panel must never render for it. */}
      {localError && !running && (
        <p className="flex items-center gap-2 font-mono-meta text-[11px] text-gold">
          <AlertTriangle className="size-3.5 shrink-0" />
          {localError}
        </p>
      )}

      {/* Actions — the button ALWAYS invokes run() (§11); validation is shown,
          never silently blocking. Disabled only while a request is in flight. */}
      <div className="flex flex-wrap items-center gap-3">
        {!response ? (
          <Button type="button" className="gap-2" disabled={running} onClick={run}>
            {running ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
            {running ? "Submitting to engine…" : MODE_LABEL[effectiveMode]}
          </Button>
        ) : (
          <>
            {onReview && (
              <Button
                type="button"
                variant="outline"
                className="gap-2 border-gold/30 text-parchment hover:bg-gold/10"
                onClick={() => onReview(canonical!, response)}
              >
                <Eye className="size-4" /> Review Breakdown
              </Button>
            )}
            <Button type="button" className="gap-2" onClick={saveDraft}>
              <Save className="size-4" /> Save Draft
            </Button>
            <Button type="button" variant="ghost" className="text-smoke" onClick={run}>
              <RotateCcw className="size-4" /> Re-run
            </Button>
          </>
        )}
      </div>

      {/* §7: live submit trace + presence diagnostic (no lyrics/keys shown). */}
      <SubmitTrace
        trace={submitTrace}
        engineStatus={engineStatus}
        artistPresent={Boolean(artistInput.trim())}
        songPresent={Boolean(songInput.trim())}
        lyricsChars={lyrics.length}
        engineHealth={engine.status}
        canAnalyze={engine.canAnalyze}
        engineVersion={engine.engineVersion}
        asyncBackground={engine.supportsAsync}
        canPollStatus={engine.canPollStatus}
        onRefreshHealth={() => engine.refresh()}
      />
    </PanelShell>
  );
}

// ── Presentational helpers ──────────────────────────────────────────────────

function PanelShell({ mode, children }: { mode: Mode; children: React.ReactNode }) {
  return (
    <div className="mb-4 space-y-4 rounded-xl border border-gold/20 bg-gold/[0.03] p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-gold" />
        <p className="font-mono-meta text-[11px] uppercase tracking-[0.18em] text-gold">
          Song Soliloquy Engine · {MODE_LABEL[mode]}
        </p>
      </div>
      {children}
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke/60">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-offwhite focus:border-gold/40 focus:outline-none"
      />
    </label>
  );
}

function Banner({ tone, children }: { tone: "error" | "warn"; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-lg border p-3 text-sm",
        tone === "error"
          ? "border-blood/30 bg-blood/10 text-[#e08585]"
          : "border-gold/30 bg-gold/10 text-gold"
      )}
    >
      {children}
    </div>
  );
}

function SubmitTrace({
  trace,
  engineStatus,
  artistPresent,
  songPresent,
  lyricsChars,
  engineHealth,
  canAnalyze,
  engineVersion,
  asyncBackground,
  canPollStatus,
  onRefreshHealth,
}: {
  trace: string[];
  engineStatus: "idle" | "submitting" | "responded" | "error";
  artistPresent: boolean;
  songPresent: boolean;
  lyricsChars: number;
  engineHealth: string;
  canAnalyze: boolean;
  engineVersion: string | null;
  asyncBackground: boolean;
  canPollStatus: boolean;
  onRefreshHealth: () => void;
}) {
  // Async polling arrived in 1.1.1; any later engine (e.g. 1.2.0 with Deep Dive
  // V2.0 guidance) keeps the same contract.
  const ASYNC_READY = "song-soliloquy-engine/1.1.1";
  const versionOk = engineVersionAtLeast(engineVersion, ASYNC_READY);
  const STATUS_LABEL: Record<typeof engineStatus, string> = {
    idle: "IDLE",
    submitting: "SUBMITTING TO ENGINE",
    responded: "ENGINE RESPONDED",
    error: "ENGINE ERROR",
  };
  const reached = new Set(trace);
  const stoppedAt = trace.length > 0 ? trace[trace.length - 1] : null;
  return (
    <div className="rounded-lg border border-white/10 bg-black/40 p-3 font-mono-meta text-[10px]">
      <div className="mb-2 flex items-center gap-2 uppercase tracking-wider">
        <span className="text-smoke/50">Engine status:</span>
        <span
          className={cn(
            engineStatus === "error"
              ? "text-[#e08585]"
              : engineStatus === "responded"
              ? "text-emerald-400"
              : engineStatus === "submitting"
              ? "text-gold"
              : "text-smoke/60"
          )}
        >
          {STATUS_LABEL[engineStatus]}
        </span>
      </div>

      <p className="mb-1 uppercase tracking-wider text-smoke/50">Submit trace</p>
      <ul className="mb-2 space-y-0.5">
        {TRACE_STAGES.map((stage) => {
          const hit = reached.has(stage);
          const isStop =
            stoppedAt === stage && engineStatus === "error" && stage !== "invoke-returned";
          return (
            <li key={stage} className="flex items-center gap-2">
              <span
                className={
                  hit ? (isStop ? "text-[#e08585]" : "text-emerald-400") : "text-smoke/30"
                }
              >
                {hit ? (isStop ? "■" : "✓") : "·"}
              </span>
              <span className={hit ? "text-parchment" : "text-smoke/40"}>{stage}</span>
              {isStop && <span className="text-[#e08585]">← stopped here</span>}
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 border-t border-white/8 pt-2 text-smoke/60">
        <span>artist present: {artistPresent ? "yes" : "no"}</span>
        <span>song present: {songPresent ? "yes" : "no"}</span>
        <span>lyrics chars: {lyricsChars}</span>
        <span>engine status: {engineHealth}</span>
        <span>canAnalyze: {String(canAnalyze)}</span>
      </div>

      {/* Async-backend readiness (v1.1.1) — the four pre-test confirmations. */}
      <div className="mt-2 border-t border-white/8 pt-2">
        <div className="mb-1 flex items-center justify-between">
          <span className="uppercase tracking-wider text-smoke/50">Backend health</span>
          <button
            type="button"
            onClick={onRefreshHealth}
            className="uppercase tracking-wider text-gold underline hover:text-gold/80"
          >
            Refresh health
          </button>
        </div>
        <ul className="space-y-0.5">
          <HealthRow
            ok={versionOk}
            label={`engine_version: ${engineVersion ?? "—"}`}
            hint={versionOk ? "" : `(expected ${ASYNC_READY} or newer)`}
          />
          <HealthRow ok={asyncBackground} label={`async_background: ${String(asyncBackground)}`} />
          <HealthRow ok={canPollStatus} label={`modes include "status": ${String(canPollStatus)}`} />
        </ul>
      </div>
    </div>
  );
}

function HealthRow({ ok, label, hint }: { ok: boolean; label: string; hint?: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={ok ? "text-emerald-400" : "text-[#e08585]"}>{ok ? "✓" : "✗"}</span>
      <span className={ok ? "text-parchment" : "text-smoke/60"}>{label}</span>
      {hint ? <span className="text-[#e08585]/70">{hint}</span> : null}
    </li>
  );
}

// Detect the OpenAI "no credits / billing" 502 so we can render an actionable
// message instead of a raw backend string. This changes NOTHING about the
// request — it only classifies the error the engine already returned.
const OPENAI_BILLING_URL =
  "https://platform.openai.com/settings/organization/billing/";
function isBillingError(text: string): boolean {
  const t = (text ?? "").toLowerCase();
  return (
    t.includes("no credits remaining") ||
    t.includes("add credits") ||
    t.includes("billing") ||
    t.includes("insufficient_quota") ||
    t.includes("exceeded your current quota")
  );
}

// Request idle / gateway timeout (Supabase's 150s synchronous limit, HTTP 504).
// This is NOT unparseable output — classify by HTTP status first so the message
// is correct regardless of the backend's error string (§12).
function isTimeoutError(detail: EngineErrorDetail | null, text: string): boolean {
  if (detail?.status === 504) return true;
  const t = (text ?? "").toLowerCase();
  return (
    t.includes("idle timeout") ||
    t.includes("timeout limit") ||
    t.includes("150s") ||
    t.includes("timed out") ||
    t.includes("gateway time-out")
  );
}

// Malformed / non-JSON model output. Only a genuine parse failure — a timeout
// must never be routed here (§7, §12).
function isParseError(text: string): boolean {
  const t = (text ?? "").toLowerCase();
  return (
    t.includes("could not be parsed as json") ||
    t.includes("parsed as json") ||
    t.includes("invalid json") ||
    t.includes("unexpected token") ||
    t.includes("json.parse")
  );
}

function FailurePanel({
  mode,
  message,
  detail,
  onRetry,
}: {
  mode: Mode;
  message: string;
  detail: EngineErrorDetail | null;
  onRetry: () => void;
}) {
  const raw = detail?.backendError ?? message;
  const billing = isBillingError(raw);
  // Timeout is classified BEFORE parse so a 504 is never mislabeled (§12).
  const timeout = !billing && isTimeoutError(detail, raw);
  const parse = !billing && !timeout && isParseError(raw);
  return (
    <div className="rounded-xl border border-blood/40 bg-blood/10 p-4 text-[#e08585]">
      <div className="mb-2 flex items-center gap-2">
        <AlertTriangle className="size-4 shrink-0" />
        <span className="font-mono-meta text-[11px] uppercase tracking-wider">
          {billing
            ? "Analysis unavailable — OpenAI account has no credits"
            : timeout
            ? "Analysis request timed out"
            : parse
            ? "Analysis failed — model returned unparseable output (usually transient)"
            : "Analysis failed"}
        </span>
      </div>

      {billing ? (
        <div className="space-y-2 text-xs text-[#e08585]/90">
          <p>
            The analysis engine reached OpenAI, but the account funding the model key has
            <span className="text-[#e08585]"> no credits remaining</span>, so OpenAI rejected the
            request (HTTP 502). This is a billing state on the OpenAI account — not a problem with
            your lyrics or this app. Your lyrics and metadata have been preserved; nothing was saved.
          </p>
          <p>
            To fix it, add credits to the OpenAI organization that owns the engine's model key, then
            retry:
          </p>
          <a
            href={OPENAI_BILLING_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-block font-mono-meta text-[11px] text-gold underline hover:text-gold/80"
          >
            {OPENAI_BILLING_URL}
          </a>
        </div>
      ) : timeout ? (
        <div className="space-y-2 text-xs text-[#e08585]/90">
          <p>
            The analysis request hit the
            <span className="text-[#e08585]"> request idle timeout (≈150s)</span> before the engine
            finished, so no canonical song was produced. This is an architecture limit on
            synchronous analysis — not your lyrics, credits, or model output. Your lyrics and
            metadata have been preserved; nothing was saved.
          </p>
          <p className="text-[#e08585]/70">
            The durable fix is server-side: run FULL/COMPLETE analysis as async background jobs and
            poll for completion (this app is already wired to poll once the function returns a job).
          </p>
        </div>
      ) : parse ? (
        <div className="space-y-2 text-xs text-[#e08585]/90">
          <p>
            The engine reached OpenAI and the model responded, but its output
            <span className="text-[#e08585]"> could not be parsed as valid JSON</span>, so no
            canonical song was produced. This is almost always
            <span className="text-[#e08585]"> transient</span> — the same lyrics usually parse fine
            on a re-run. Your lyrics and metadata have been preserved; nothing was saved.
          </p>
          <p className="text-[#e08585]/70">
            If it keeps happening on the same lyrics, the durable fix is server-side (enforcing
            structured JSON output in the analysis function).
          </p>
        </div>
      ) : (
        <p className="text-xs text-[#e08585]/90">
          The analysis service returned an error. Your lyrics and metadata have been preserved —
          nothing was saved and no page was created.
        </p>
      )}

      <dl className="mt-3 grid grid-cols-[110px_1fr] gap-x-4 gap-y-1.5 border-t border-blood/25 pt-3 font-mono-meta text-[10px]">
        <FailRow label="HTTP status" value={detail?.status ?? "—"} />
        <FailRow label="Mode" value={detail?.mode ?? mode} />
        <FailRow label="Engine version" value={detail?.engineVersion ?? "—"} />
        <FailRow label="Model" value={detail?.model ?? "—"} />
        <FailRow label="Backend error" value={detail?.backendError ?? message} wrap />
      </dl>

      {detail?.rawBody ? (
        <details className="mt-3 border-t border-blood/25 pt-3">
          <summary className="cursor-pointer font-mono-meta text-[10px] uppercase tracking-wider text-[#e08585]/80 hover:text-[#e08585]">
            Technical details
          </summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded-lg border border-blood/20 bg-black/40 p-3 font-mono-meta text-[10px] leading-relaxed text-[#e08585]/80 whitespace-pre-wrap break-words">
            {detail.rawBody}
          </pre>
        </details>
      ) : null}

      <div className="mt-4">
        <Button
          type="button"
          variant="outline"
          className="gap-2 border-blood/40 text-[#e08585] hover:bg-blood/15"
          onClick={onRetry}
        >
          <RotateCcw className="size-4" /> Retry analysis
        </Button>
      </div>
    </div>
  );
}

function FailRow({ label, value, wrap }: { label: string; value: unknown; wrap?: boolean }) {
  return (
    <>
      <dt className="text-[#e08585]/60 uppercase tracking-wider">{label}</dt>
      <dd className={cn("text-[#e08585]", wrap ? "break-words" : "truncate")}>
        {value == null || value === "" ? "—" : String(value)}
      </dd>
    </>
  );
}

function ResultSummary({
  response,
  canonical,
}: {
  response: AnalysisResponse;
  canonical: Record<string, any>;
}) {
  const c = response.validation?.counts;
  const audit = response.language_audit;
  const errors = response.validation?.errors ?? [];
  const warnings = response.validation?.warnings ?? [];

  // State C (ok) → valid & complete. State B (song present, ok:false) →
  // returned but INCOMPLETE; keep as draft, never auto-publish.
  const valid = response.ok === true;

  return (
    <div
      className={cn(
        "rounded-xl border p-4",
        valid ? "border-emerald-500/25 bg-emerald-500/[0.05]" : "border-gold/30 bg-gold/[0.06]"
      )}
    >
      <div className={cn("mb-3 flex items-center gap-2", valid ? "text-emerald-400" : "text-gold")}>
        {valid ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
        <span className="font-mono-meta text-[11px] uppercase tracking-wider">
          {valid ? "Analysis complete" : "Analysis returned — incomplete (review required)"}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono-meta text-[11px] text-smoke sm:grid-cols-3">
        <Stat label="Bar analysis" value={c?.bar_analysis} />
        <Stat label="Wordplay bars" value={c?.wordplay_bars} />
        <Stat label="Figurative language" value={c?.figurative_language} />
        <Stat label="Entendres" value={c?.entendres} />
        <Stat label="Key bars" value={c?.key_bars} />
        <Stat label="Hottest bar score" value={canonical?.hottest_bar?.score} />
        <Stat label="Engine" value={response.engine_version} />
        <Stat label="Status" value={canonical?.export_status ?? "—"} />
      </dl>

      {audit && (
        <div className="mt-3 border-t border-white/8 pt-3">
          <p className="mb-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-gold">Language audit</p>
          <dl className="grid grid-cols-3 gap-x-6 font-mono-meta text-[11px] text-smoke">
            <Stat label="Metaphors / figurative" value={audit.figurative_language_detected} />
            <Stat label="Wordplay bars" value={audit.wordplay_bars_detected} />
            <Stat label="Entendres" value={audit.entendres_detected} />
          </dl>
        </div>
      )}

      {(errors.length > 0 || warnings.length > 0) && (
        <div className="mt-3 border-t border-white/8 pt-3">
          <p className="mb-1.5 font-mono-meta text-[10px] uppercase tracking-wider text-gold">
            Review required ({errors.length} errors · {warnings.length} warnings)
          </p>
          <div className="space-y-1">
            {[...errors, ...warnings].slice(0, 8).map((issue: ValidationIssue, i) => (
              <p key={`${issue.code}-${i}`} className="font-mono-meta text-[10px] text-[#e08585]/80">
                <span className="mr-1 text-smoke/50">{issue.code}</span>
                {issue.message}
              </p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: unknown }) {
  return (
    <div>
      <dt className="text-smoke/50">{label}</dt>
      <dd className="text-offwhite">{value == null ? "—" : String(value)}</dd>
    </div>
  );
}

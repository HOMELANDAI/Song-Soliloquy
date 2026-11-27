import { useEffect, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { SectionHeading } from "../common/SectionHeading";
import { useEngine } from "../../store/EngineStore";
import { EngineInvocationError, type CancelToken } from "../../lib/songSoliloquyEngine";
import { engineSupportsDiagnostics, runLyricDiagnostics, type DiagnosticsProgress } from "../../lib/diagnostics/diagnosticsEngine";
import { runId, useSavedDiagnostics } from "../../lib/diagnostics/diagnosticsStore";
import { EMPTY_METADATA, type DiagnosticsInput, type DiagnosticsRun } from "../../lib/diagnostics/types";
import { DiagnosticsForm } from "../diagnostics/DiagnosticsForm";
import { DiagnosticsReport, notifySaveError } from "../diagnostics/DiagnosticsReport";
import { SavedDiagnosticsList } from "../diagnostics/SavedDiagnosticsList";

const STEPS = [
  ["Lock", "Every line keeps its exact text and gets a stable ID."],
  ["Analyze", "Engine V2.0 runs the full Mode B diagnostic sweep."],
  ["Verify", "The server checks the schema, every anchor, coverage and the rubric."],
  ["Review", "Read the report, then save the reviewed result."],
] as const;

function friendlyError(error: unknown): string {
  const message = error instanceof EngineInvocationError ? error.detail.backendError : error instanceof Error ? error.message : String(error);
  if (/mode must be one of/i.test(message)) {
    return "The deployed engine doesn't support Analyze Lyrics yet. Deploy song-soliloquy-analyze 1.3.0 or newer.";
  }
  return message;
}

/** Analyze Lyrics — Deep Dive V2.0 Mode B, separate from the Library and the v1.1 upload. */
export function AnalyzeLyricsPage() {
  const engine = useEngine();
  const { ensureCapabilities } = engine;
  useEffect(() => {
    void ensureCapabilities();
  }, [ensureCapabilities]);
  const supportsDiagnostics = engine.capabilities ? engineSupportsDiagnostics(engine.capabilities.modes) : null;

  const [input, setInput] = useState<DiagnosticsInput>({ lyrics: "", metadata: EMPTY_METADATA, scope: "full_song" });
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [progress, setProgress] = useState<DiagnosticsProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<{ run: DiagnosticsRun; input: DiagnosticsInput } | null>(null);
  const cancelRef = useRef<CancelToken | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const { items, save, remove } = useSavedDiagnostics();

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Stop polling if the user leaves the page; the job itself is not cancelled.
  useEffect(() => () => void (cancelRef.current && (cancelRef.current.cancelled = true)), []);

  const show = (run: DiagnosticsRun, runInput: DiagnosticsInput) => {
    setCurrent({ run, input: runInput });
    requestAnimationFrame(() => reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const analyze = async () => {
    const token: CancelToken = { cancelled: false };
    const snapshot = input;
    cancelRef.current = token;
    setRunning(true);
    setError(null);
    setStartedAt(Date.now());
    setNow(Date.now());
    setProgress({ stage: "submitting", elapsedMs: 0, source: null });
    try {
      show(await runLyricDiagnostics(snapshot, { onProgress: setProgress, signal: token }), snapshot);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setRunning(false);
      cancelRef.current = null;
    }
  };

  const savedIds = new Set(items.map((i) => i.id));
  const activeId = current ? runId(current.run) : null;
  const disabledReason =
    supportsDiagnostics === false
      ? `Analyze Lyrics needs engine 1.3.0 or newer — the deployed engine is ${engine.engineVersion ?? "older"}. Deploy song-soliloquy-analyze to enable it.`
      : null;

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-12 md:py-16">
      <SectionHeading
        eyebrow="Lyric diagnostics · Engine V2.0"
        title="Analyze Lyrics"
        subtitle="Paste lyrics. The engine locks every line, runs the full V2.0 diagnostic sweep, and the server checks every quoted phrase against your source before anything is shown."
      />

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <DiagnosticsForm
            value={input}
            onChange={setInput}
            onSubmit={analyze}
            onCancel={() => cancelRef.current && (cancelRef.current.cancelled = true)}
            running={running}
            progress={progress}
            elapsedMs={running ? now - startedAt : 0}
            disabledReason={disabledReason}
          />
          {error && (
            <div className="flex gap-3 rounded-xl border border-[#e08585]/30 bg-[#e08585]/10 px-4 py-3 text-sm text-[#f3c1c1]" role="alert">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span className="break-words">{error}</span>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <SavedDiagnosticsList
            items={items}
            activeId={activeId}
            onOpen={(item) => show(item.run, item.input)}
            onRemove={(id) => {
              try {
                remove(id);
              } catch (e) {
                notifySaveError(e);
              }
            }}
          />
          <ol className="space-y-3 rounded-2xl border border-white/8 bg-black/30 p-5">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[1.75rem_1fr] gap-2">
                <span className="font-mono-meta text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <div className="text-sm text-offwhite">{title}</div>
                  <div className="text-xs leading-relaxed text-smoke">{body}</div>
                </div>
              </li>
            ))}
            <li className="border-t border-white/8 pt-3 text-xs leading-relaxed text-smoke">
              Text-only: no recording is heard and no web research runs, so rhyme and delivery findings are provisional and references stay unverified.
            </li>
          </ol>
        </div>
      </div>

      <div ref={reportRef} className="scroll-mt-20">
        {current && (
          <div className="mt-16 border-t border-white/8 pt-12">
            <DiagnosticsReport
              key={activeId ?? undefined}
              run={current.run}
              input={current.input}
              saved={activeId !== null && savedIds.has(activeId)}
              onSave={() => {
                try {
                  save(current.input, current.run);
                  toast.success("Saved to Analyze Lyrics.");
                } catch (e) {
                  notifySaveError(e);
                }
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

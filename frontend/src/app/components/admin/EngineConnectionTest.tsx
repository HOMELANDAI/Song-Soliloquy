import { CheckCircle2, XCircle, Loader2, Plug } from "lucide-react";
import { activeKeyKind } from "../../lib/supabaseClient";
import { useEngine } from "../../store/EngineStore";

// ─────────────────────────────────────────────────────────────────────────────
// Temporary runtime diagnostic (spec: "SONG SOLILOQUY ENGINE CONNECTION").
//
// Must be exercised from the RUNNING PREVIEW APP. It reads the PERSISTED health
// result from EngineStore, so the payload survives re-renders / route changes
// and only changes when another TEST ENGINE request replaces it. Never logs API
// keys.
// ─────────────────────────────────────────────────────────────────────────────

const FIELD_ORDER = [
  "ok",
  "engine_version",
  "schema_version",
  "model",
  "openai_configured",
  "language_audit",
  "enforced_detection",
  "analysis_guidance",
  "modes",
  "error",
];

export function EngineConnectionTest() {
  const engine = useEngine();
  const testing = engine.status === "checking";
  const payload = engine.lastHealthResult as Record<string, unknown> | null;
  const hardError = engine.lastHealthError;
  const checkedAt = engine.lastHealthCheckedAt;

  const runTest = async () => {
    await engine.refresh();
    // eslint-disable-next-line no-console
    console.log("[Song Soliloquy Engine] health payload:", engine.lastHealthResult);
  };

  const success = engine.status === "ready" || engine.status === "misconfigured";

  return (
    <div className="mb-8 rounded-xl border border-white/8 bg-black/20 p-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-mono-meta text-[11px] uppercase tracking-[0.18em] text-smoke/70">
            Song Soliloquy Engine Connection
          </h2>
          <p className="mt-1 text-sm text-smoke">
            Runtime test of{" "}
            <span className="text-offwhite">song-soliloquy-analyze</span> via the
            connected Supabase client · status:{" "}
            <span className="text-gold">{engine.status}</span> · key:{" "}
            <span className="text-gold">{activeKeyKind}</span>
          </p>
        </div>
        <button
          onClick={runTest}
          disabled={testing}
          className="flex shrink-0 items-center gap-2 rounded-lg border border-gold/30 bg-gold/10 px-5 py-2.5 font-mono-meta text-[12px] uppercase tracking-wider text-gold hover:bg-gold/20 disabled:opacity-50"
        >
          {testing ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plug className="size-4" />
          )}
          {testing ? "Testing…" : "Test Engine"}
        </button>
      </div>

      {(payload || hardError) && (
        <div className="mt-4 rounded-lg border border-white/8 bg-black/40 p-4">
          <div className="flex items-center gap-2">
            {success ? (
              <CheckCircle2 className="size-4 text-emerald-400" />
            ) : (
              <XCircle className="size-4 text-red-400" />
            )}
            <span className="text-sm text-offwhite">
              {success
                ? engine.status === "ready"
                  ? "Engine connected."
                  : "Engine connected, but AI analysis is not configured."
                : hardError ?? "Engine reported an error."}
            </span>
          </div>

          {payload && (
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 font-mono-meta text-[11px] text-smoke sm:grid-cols-4">
              {FIELD_ORDER.filter((k) => k in payload).map((k) => {
                const v = payload[k];
                return (
                  <div key={k}>
                    <dt className="text-smoke/50">{k}</dt>
                    <dd className="break-words text-offwhite">
                      {v == null
                        ? "null"
                        : Array.isArray(v)
                        ? v.join(", ")
                        : typeof v === "object"
                        ? JSON.stringify(v)
                        : String(v)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          )}

          {payload && (
            <pre className="mt-3 max-h-64 overflow-auto rounded-md border border-white/8 bg-black/50 p-3 font-mono-meta text-[10px] leading-relaxed text-smoke">
              {JSON.stringify(payload, null, 2)}
            </pre>
          )}

          {checkedAt && (
            <p className="mt-3 font-mono-meta text-[10px] uppercase tracking-wider text-smoke/50">
              Last checked: {new Date(checkedAt).toLocaleString()}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

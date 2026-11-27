// ─────────────────────────────────────────────────────────────────────────────
// EngineStore — session-cached capability + health state for the Song Soliloquy
// analysis engine (spec §6, §7, §24, §25).
//
// Discovers backend capabilities via the bridge's `health` mode and PERSISTS the
// latest result for the whole preview session. It never re-fetches on every
// render and never resets to "idle" because of a component/provider/route
// re-render or effect cleanup — only an explicit new health request replaces
// the stored result.
// ─────────────────────────────────────────────────────────────────────────────

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  getEngineCapabilities,
  type EngineCapabilities,
} from "../lib/songSoliloquyEngine";

export type EngineStatus =
  | "idle"
  | "checking"
  | "ready"
  | "unavailable"
  | "misconfigured";

interface EngineStore {
  status: EngineStatus;
  capabilities: EngineCapabilities | null;
  error: string | null;
  // Persisted latest health result for the current preview session.
  lastHealthResult: EngineCapabilities | null;
  lastHealthError: string | null;
  lastHealthCheckedAt: string | null;
  /** Lazily discover capabilities. Cached for the session; safe to call repeatedly. */
  ensureCapabilities: () => Promise<void>;
  /** Force a fresh capability check (e.g. the TEST ENGINE button / manual retry). */
  refresh: () => Promise<void>;
  // Derived, capability-aware flags.
  canAnalyze: boolean;
  canComplete: boolean;
  canValidate: boolean;
  supportsLanguageAudit: boolean;
  /** Backend advertises async background jobs + the `status` polling mode (v1.1.1+). */
  supportsAsync: boolean;
  canPollStatus: boolean;
  engineVersion: string | null;
}

const Ctx = createContext<EngineStore | null>(null);

export function EngineProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<EngineStatus>("idle");
  const [capabilities, setCapabilities] = useState<EngineCapabilities | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastHealthResult, setLastHealthResult] = useState<EngineCapabilities | null>(null);
  const [lastHealthError, setLastHealthError] = useState<string | null>(null);
  const [lastHealthCheckedAt, setLastHealthCheckedAt] = useState<string | null>(null);
  // Dedupe concurrent discovery calls within a session.
  const inflight = useRef<Promise<void> | null>(null);

  const runCheck = useCallback(async () => {
    setStatus("checking");
    setError(null);
    try {
      const caps = await getEngineCapabilities();
      const checkedAt = new Date().toISOString();
      setCapabilities(caps);

      if (caps.ok && caps.openai_configured) {
        // Success — persist the complete payload; do not clear it afterward.
        setLastHealthResult(caps);
        setLastHealthError(null);
        setLastHealthCheckedAt(checkedAt);
        setStatus("ready");
      } else if (caps.ok && !caps.openai_configured) {
        setLastHealthResult(caps);
        setLastHealthError(null);
        setLastHealthCheckedAt(checkedAt);
        setStatus("misconfigured");
        setError(
          "Song Soliloquy analysis engine is connected, but AI analysis is not configured."
        );
      } else {
        const msg =
          (caps as any)?.error ??
          "Song Soliloquy analysis engine is currently unavailable.";
        setLastHealthResult(caps);
        setLastHealthError(msg);
        setLastHealthCheckedAt(checkedAt);
        setStatus("unavailable");
        setError(msg);
      }
    } catch (err) {
      // Never destroy imported JSON or pasted lyrics — only capability state.
      const msg = err instanceof Error ? err.message : String(err);
      setCapabilities(null);
      setLastHealthError(msg);
      setLastHealthCheckedAt(new Date().toISOString());
      setStatus("unavailable");
      setError("Song Soliloquy analysis engine is currently unavailable.");
    }
  }, []);

  const ensureCapabilities = useCallback(async () => {
    // Already resolved this session — skip.
    if (status === "ready" || status === "misconfigured") return;
    if (inflight.current) return inflight.current;
    const p = runCheck().finally(() => {
      inflight.current = null;
    });
    inflight.current = p;
    return p;
  }, [status, runCheck]);

  const refresh = useCallback(async () => {
    inflight.current = null;
    return runCheck();
  }, [runCheck]);

  const value = useMemo<EngineStore>(() => {
    const modes = capabilities?.modes ?? [];
    return {
      status,
      capabilities,
      error,
      lastHealthResult,
      lastHealthError,
      lastHealthCheckedAt,
      ensureCapabilities,
      refresh,
      canAnalyze: modes.includes("full"),
      canComplete: modes.includes("complete"),
      canValidate: modes.includes("validate"),
      supportsLanguageAudit: capabilities?.language_audit === true,
      supportsAsync: capabilities?.async_background === true,
      canPollStatus: modes.includes("status"),
      engineVersion: capabilities?.engine_version ?? null,
    };
  }, [
    status,
    capabilities,
    error,
    lastHealthResult,
    lastHealthError,
    lastHealthCheckedAt,
    ensureCapabilities,
    refresh,
  ]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useEngine(): EngineStore {
  const ctx = useContext(Ctx);
  if (!ctx) {
    throw new Error("useEngine must be used within an EngineProvider");
  }
  return ctx;
}

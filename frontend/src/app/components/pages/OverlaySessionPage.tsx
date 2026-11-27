import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { CURRENT_SESSION_KEY, subscribeToSession, type TransportStatus } from "../../lib/live/presentation/transport";
import type { LivePresentationState } from "../../lib/live/presentation/types";
import { OverlayCanvas, PresentationOverlay, useTransparentPage } from "../overlays/PresentationOverlay";

const dim = (v: string | null, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 100 && n <= 8000 ? Math.round(n) : d;
};

/**
 * /overlay/live/:sessionId — Browser Source. Renders Program only. Receives the
 * current state immediately on load/reconnect (Realtime presence), plus the
 * same-browser channel and, with ?bridge=http://127.0.0.1:4466, the local bridge.
 * /overlay/live (no id) follows this browser's current studio session.
 */
export function OverlaySessionPage() {
  useTransparentPage();
  const params = useParams();
  const [search] = useSearchParams();
  const sessionId = params.sessionId || (typeof localStorage !== "undefined" ? localStorage.getItem(CURRENT_SESSION_KEY) : null) || "";
  const w = dim(search.get("w"), 1920);
  const h = dim(search.get("h"), 1080);
  const [state, setState] = useState<LivePresentationState | null>(null);
  const [status, setStatus] = useState<TransportStatus>("connecting");

  useEffect(() => {
    if (!sessionId) return;
    return subscribeToSession(sessionId, { preview: search.get("preview") === "1", bridge: search.get("bridge") }, setState, setStatus);
  }, [sessionId, search]);

  return (
    <OverlayCanvas w={w} h={h}>
      <PresentationOverlay payload={state?.program ?? null} w={w} h={h} />
      {search.get("debug") === "1" && (
        <div data-overlay-status={status} style={{ position: "absolute", right: 16, top: 16, font: "14px monospace", color: "#9fb", background: "#000a", padding: "4px 8px" }}>
          {sessionId ? `${status} · rev ${state?.revision ?? "—"}` : "no session"}
        </div>
      )}
    </OverlayCanvas>
  );
}

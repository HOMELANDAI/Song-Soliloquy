// Shared overlay transport. The Browser Source (OBS/Streamlabs) runs in its own
// browser process, so localStorage alone cannot sync it. Primary transport:
// Supabase Realtime presence on a per-session channel — the studio tracks the
// current public state, so a Browser Source receives it immediately on load or
// reconnect. Same-browser preview uses BroadcastChannel; the companion bridge
// adds a local SSE path. Receivers apply states monotonically by revision.
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../../supabaseClient";
import { acceptState } from "./session";
import type { LivePresentationState } from "./types";

export const channelName = (sessionId: string) => `ss-live-session:${sessionId}`;
const localKey = (sessionId: string) => `song-soliloquy.liveSession.public:${sessionId}`;
export const CURRENT_SESSION_KEY = "song-soliloquy.liveSession.current";

export interface OverlayPresence {
  key: string;
  ack: number;
  preview: boolean;
  at: string;
  transport: string;
}

export type TransportStatus = "connecting" | "connected" | "disconnected";

/** Studio side: publish the current public state; observe which Browser Sources acknowledge it. */
export function createStudioPublisher(sessionId: string, onOverlays: (list: OverlayPresence[]) => void, onStatus?: (s: TransportStatus) => void) {
  let latest: LivePresentationState | null = null;
  let subscribed = false;
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(channelName(sessionId)) : null;
  const local = new Map<string, OverlayPresence>();
  let remote: OverlayPresence[] = [];
  const emit = () => onOverlays([...remote, ...local.values()]);
  bc?.addEventListener("message", (e) => {
    const m = e.data;
    if (m?.type === "ack") {
      local.set(m.key, { key: m.key, ack: m.ack, preview: !!m.preview, at: new Date().toISOString(), transport: "local" });
      emit();
    } else if (m?.type === "hello" && latest) bc.postMessage({ type: "state", state: latest });
  });

  const channel: RealtimeChannel = supabase.channel(channelName(sessionId), { config: { presence: { key: "studio" } } });
  channel
    .on("presence", { event: "sync" }, () => {
      const st = channel.presenceState<any>();
      remote = Object.entries(st).flatMap(([key, metas]) =>
        key === "studio" ? [] : (metas as any[]).filter((m) => m.role === "overlay").map((m) => ({ key, ack: m.ack ?? -1, preview: !!m.preview, at: m.at, transport: "realtime" })),
      );
      emit();
    })
    .subscribe((status) => {
      subscribed = status === "SUBSCRIBED";
      onStatus?.(subscribed ? "connected" : status === "CLOSED" || status === "CHANNEL_ERROR" || status === "TIMED_OUT" ? "disconnected" : "connecting");
      if (subscribed && latest) void channel.track({ role: "studio", state: latest });
    });

  return {
    publish(state: LivePresentationState) {
      latest = state;
      try {
        localStorage.setItem(localKey(sessionId), JSON.stringify(state));
        localStorage.setItem(CURRENT_SESSION_KEY, sessionId);
      } catch {
        /* noop */
      }
      bc?.postMessage({ type: "state", state });
      if (subscribed) void channel.track({ role: "studio", state });
    },
    close() {
      bc?.close();
      void supabase.removeChannel(channel);
    },
  };
}

/** Browser Source side: receive the newest state from every available transport. */
export function subscribeToSession(
  sessionId: string,
  opts: { preview?: boolean; bridge?: string | null },
  onState: (s: LivePresentationState) => void,
  onStatus: (s: TransportStatus) => void,
) {
  let current: LivePresentationState | null = null;
  const key = `overlay-${Math.random().toString(36).slice(2, 10)}`;
  // Report "connected" if any cross-process transport is up.
  const up = { realtime: "connecting" as TransportStatus, bridge: (opts.bridge ? "connecting" : "disconnected") as TransportStatus };
  const report = () => onStatus(up.realtime === "connected" || up.bridge === "connected" ? "connected" : up.realtime === "connecting" || up.bridge === "connecting" ? "connecting" : "disconnected");
  const accept = (incoming: LivePresentationState | null | undefined) => {
    const next = acceptState(current, incoming, sessionId);
    if (next !== current && next) {
      current = next;
      onState(next);
      ack();
    }
  };

  // Same-browser (preview iframe, local testing).
  try {
    accept(JSON.parse(localStorage.getItem(localKey(sessionId)) ?? "null"));
  } catch {
    /* noop */
  }
  const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(channelName(sessionId)) : null;
  bc?.addEventListener("message", (e) => e.data?.type === "state" && accept(e.data.state));
  bc?.postMessage({ type: "hello" });

  // Cross-process: Supabase Realtime presence.
  let subscribed = false;
  const channel = supabase.channel(channelName(sessionId), { config: { presence: { key } } });
  channel
    .on("presence", { event: "sync" }, () => {
      const metas = (channel.presenceState<any>().studio ?? []) as any[];
      for (const m of metas) accept(m?.state);
    })
    .subscribe((status) => {
      subscribed = status === "SUBSCRIBED";
      up.realtime = subscribed ? "connected" : status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED" ? "disconnected" : "connecting";
      report();
      if (subscribed) ack();
    });

  // Local companion bridge (Server-Sent Events).
  let es: EventSource | null = null;
  if (opts.bridge && typeof EventSource !== "undefined") {
    es = new EventSource(`${opts.bridge.replace(/\/$/, "")}/session/${encodeURIComponent(sessionId)}/events`);
    es.onmessage = (e) => {
      try {
        accept(JSON.parse(e.data));
      } catch {
        /* noop */
      }
    };
    es.onopen = () => {
      up.bridge = "connected";
      report();
    };
    es.onerror = () => {
      up.bridge = "disconnected";
      report();
    };
  }

  function ack() {
    const rev = current?.revision ?? -1;
    bc?.postMessage({ type: "ack", key, ack: rev, preview: !!opts.preview });
    if (subscribed) void channel.track({ role: "overlay", ack: rev, preview: !!opts.preview, at: new Date().toISOString() });
  }

  return () => {
    bc?.close();
    es?.close();
    void supabase.removeChannel(channel);
  };
}

// Local companion bridge client (song-soliloquy-broadcast-bridge). The bridge
// runs on the creator's machine, holds the OBS/Streamlabs credentials itself,
// and exposes a paired, localhost-only control socket. Requests are forwarded
// as { type: "call", id, method, args } to the bridge's provider adapter.
import {
  BroadcastError, NO_CAPABILITIES, OPEN, UNKNOWN_STATUS, browserSocketFactory,
  type BroadcastCapabilities, type BroadcastEventListener, type BroadcastProvider, type BroadcastScene, type BroadcastStatus,
  type ConnectionConfig, type ProviderVersion, type SocketFactory, type SocketLike,
} from "./types";

export const BRIDGE_DEFAULT_PORT = 4466;

export class BridgeAdapter implements BroadcastProvider {
  readonly id = "bridge" as const;
  label = "Companion bridge";
  private ws: SocketLike | null = null;
  private seq = 0;
  private pending = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private listeners = new Set<BroadcastEventListener>();
  private caps: BroadcastCapabilities = { ...NO_CAPABILITIES };
  private version: ProviderVersion | null = null;
  private purposeful = false;
  /** Browser Sources following each session through the bridge (SSE). */
  sessionClients = new Map<string, { count: number; revision: number }>();
  private sessionListeners = new Set<() => void>();
  onSessionClients(l: () => void) {
    this.sessionListeners.add(l);
    return () => void this.sessionListeners.delete(l);
  }
  /** HTTP origin of the bridge, used for overlay session sync. */
  origin = "";
  /** Short-lived session token issued after pairing (memory only). */
  token = "";

  constructor(private socketFactory: SocketFactory = browserSocketFactory) {}

  connect(config: ConnectionConfig): Promise<void> {
    if (this.ws) void this.disconnect();
    this.purposeful = false;
    this.origin = `http://${config.host}:${config.port}`;
    const url = `ws://${config.host}:${config.port}/control`;
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (e: BroadcastError) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        void this.disconnect();
        reject(e);
      };
      const timer = setTimeout(() => fail(new BroadcastError("timeout", `The companion bridge did not answer at ${url}.`)), config.timeoutMs ?? 8000);
      if (!config.pairingCode) return fail(new BroadcastError("auth", "Enter the pairing code printed by the companion bridge."));
      let ws: SocketLike;
      try {
        ws = this.socketFactory(url);
      } catch (e) {
        return fail(new BroadcastError("blocked", `The browser refused to open ${url}: ${String((e as Error)?.message ?? e)}`));
      }
      this.ws = ws;
      ws.onerror = () => !settled && fail(new BroadcastError("unreachable", `Could not reach the companion bridge at ${url}. Is it running?`));
      ws.onclose = (ev) => {
        if (!settled) return fail(new BroadcastError(ev.code === 4401 ? "auth" : "unreachable", ev.code === 4401 ? "The bridge rejected the pairing code." : `Bridge connection closed (${ev.code}).`));
        this.ws = null;
        for (const [, p] of this.pending) p.reject(new BroadcastError("not-connected", "Bridge connection closed."));
        this.pending.clear();
        this.listeners.forEach((l) => l({ type: "closed", code: ev.code, reason: ev.reason, expected: this.purposeful }));
      };
      ws.onopen = () => ws.send(JSON.stringify({ type: "pair", code: config.pairingCode }));
      ws.onmessage = (ev) => {
        let msg: any;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === "paired") {
          this.token = msg.token ?? "";
          this.caps = { ...NO_CAPABILITIES, ...(msg.capabilities ?? {}) };
          this.version = msg.version ?? null;
          this.label = `Companion bridge → ${msg.version?.provider ?? "provider"}`;
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
        } else if (msg.type === "error" && !settled) {
          fail(new BroadcastError(msg.code ?? "provider", msg.message ?? "Bridge error"));
        } else if (msg.type === "event") {
          if (msg.event?.type === "capabilities") this.caps = { ...NO_CAPABILITIES, ...msg.event.capabilities };
          else if (msg.event?.type === "session-clients") {
            this.sessionClients.set(msg.event.sessionId, { count: msg.event.count, revision: msg.event.revision });
            this.sessionListeners.forEach((l) => l());
          }
          else this.listeners.forEach((l) => l(msg.event));
        } else if (msg.type === "response") {
          const p = this.pending.get(msg.id);
          if (!p) return;
          this.pending.delete(msg.id);
          clearTimeout(p.timer);
          if (msg.ok) p.resolve(msg.result);
          else p.reject(new BroadcastError(msg.code ?? "provider", msg.message ?? "Bridge command failed"));
        }
      };
    });
  }

  private call<T = any>(method: string, ...args: unknown[]): Promise<T> {
    const ws = this.ws;
    if (!ws || ws.readyState !== OPEN) return Promise.reject(new BroadcastError("not-connected", "Bridge is not connected."));
    const id = `b-${++this.seq}`;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => this.pending.delete(id) && reject(new BroadcastError("timeout", `Bridge did not answer ${method}.`)), 10000);
      this.pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ type: "call", id, method, args }));
    });
  }

  /** Push overlay session state to the bridge (served to Browser Sources over SSE). */
  sendSession(state: unknown) {
    if (this.ws?.readyState === OPEN) this.ws.send(JSON.stringify({ type: "session", state }));
  }

  async disconnect() {
    this.purposeful = true;
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.close(1000);
      } catch {
        /* noop */
      }
      ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null;
      this.listeners.forEach((l) => l({ type: "closed", code: 1000, expected: true }));
    }
  }
  subscribe(l: BroadcastEventListener) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }
  async getCapabilities() {
    return this.ws ? this.caps : { ...NO_CAPABILITIES };
  }
  async getVersion() {
    return this.version ?? { provider: "Companion bridge" };
  }
  async getStatus(): Promise<BroadcastStatus> {
    return { ...UNKNOWN_STATUS, ...(await this.call<BroadcastStatus>("getStatus")) };
  }
  getScenes() { return this.call<BroadcastScene[]>("getScenes"); }
  setScene(id: string) { return this.call<void>("setScene", id); }
  setPreviewScene(id: string) { return this.call<void>("setPreviewScene", id); }
  triggerTransition() { return this.call<void>("triggerTransition"); }
  startStreaming() { return this.call<void>("startStreaming"); }
  stopStreaming() { return this.call<void>("stopStreaming"); }
  startRecording() { return this.call<void>("startRecording"); }
  stopRecording() { return this.call<void>("stopRecording"); }
  saveReplay() { return this.call<void>("saveReplay"); }
  createScene(name: string) { return this.call<void>("createScene", name); }
  getStats() { return this.call<any>("getStats"); }
  getInputs() { return this.call<any>("getInputs"); }
  setInputMute(input: string, muted: boolean) { return this.call<void>("setInputMute", input, muted); }
}

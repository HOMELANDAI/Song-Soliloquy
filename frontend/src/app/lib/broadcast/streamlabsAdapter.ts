// Streamlabs Desktop adapter — the app's own Remote Control API, verified
// against stream-labs/desktop (app/services/api/tcp-server/tcp-server.ts):
// SockJS server on 127.0.0.1:59650 under prefix /api (raw WebSocket endpoint
// /api/websocket), newline-delimited JSON-RPC 2.0, and an explicit
// TcpServerService.auth(token) call for websocket clients (token from
// Settings → Remote Control). This is NOT OBS WebSocket; no OBS v5 messages.
import {
  BroadcastError, NO_CAPABILITIES, OPEN, UNKNOWN_STATUS, browserSocketFactory,
  type BroadcastCapabilities, type BroadcastEventListener, type BroadcastProvider, type BroadcastScene, type BroadcastStatus,
  type ConnectionConfig, type ProviderVersion, type SocketFactory, type SocketLike,
} from "./types";

export const STREAMLABS_DEFAULT_PORT = 59650;

export class StreamlabsAdapter implements BroadcastProvider {
  readonly id = "streamlabs" as const;
  readonly label = "Streamlabs Desktop";
  private ws: SocketLike | null = null;
  private seq = 0;
  private pending = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private listeners = new Set<BroadcastEventListener>();
  private scenes: BroadcastScene[] = [];
  private purposeful = false;

  constructor(private socketFactory: SocketFactory = browserSocketFactory) {}

  connect(config: ConnectionConfig): Promise<void> {
    if (this.ws) this.teardown();
    this.purposeful = false;
    const url = `ws://${config.host}:${config.port}/api/websocket`;
    const timeoutMs = config.timeoutMs ?? 8000;
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (e: BroadcastError) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.teardown();
        reject(e);
      };
      const timer = setTimeout(() => fail(new BroadcastError("timeout", `No response from Streamlabs Desktop at ${url}.`)), timeoutMs);
      if (!config.secret) return fail(new BroadcastError("auth", "Streamlabs Desktop needs its Remote Control token (Settings → Remote Control → show details)."));
      let ws: SocketLike;
      try {
        ws = this.socketFactory(url);
      } catch (e) {
        return fail(new BroadcastError("blocked", `The browser refused to open ${url}: ${String((e as Error)?.message ?? e)}`));
      }
      this.ws = ws;
      ws.onerror = () => {
        if (!settled) fail(new BroadcastError("unreachable", `Could not reach Streamlabs Desktop at ${url}. Enable Settings → Remote Control.`));
      };
      ws.onclose = (ev) => {
        if (!settled) return fail(new BroadcastError("unreachable", `Connection to ${url} closed (${ev.code}).`));
        this.ws = null;
        this.rejectAll(new BroadcastError("not-connected", "Connection to Streamlabs Desktop closed."));
        this.listeners.forEach((l) => l({ type: "closed", code: ev.code, reason: ev.reason, expected: this.purposeful }));
      };
      ws.onmessage = (ev) => {
        for (const line of String(ev.data).split("\n")) if (line.trim()) this.onMessage(line);
      };
      ws.onopen = async () => {
        try {
          await this.call("TcpServerService", "auth", [config.secret]);
        } catch (e) {
          return fail(new BroadcastError("auth", `Streamlabs Desktop rejected the token: ${(e as Error).message}`));
        }
        try {
          // Event subscriptions — each returns a SUBSCRIPTION resource.
          await Promise.all([
            this.call("ScenesService", "sceneSwitched"),
            this.call("ScenesService", "sceneAdded"),
            this.call("ScenesService", "sceneRemoved"),
            this.call("StreamingService", "streamingStatusChange"),
            this.call("StreamingService", "recordingStatusChange"),
            this.call("StreamingService", "replayBufferStatusChange"),
          ]);
        } catch {
          /* events are optional; status polling still works */
        }
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve();
        }
      };
    });
  }

  private onMessage(raw: string) {
    let msg: any;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    const result = msg?.result;
    if (result?._type === "EVENT" && result.emitter === "STREAM") {
      const name = String(result.resourceId ?? "").split(".")[1];
      const data = result.data;
      if (name === "sceneSwitched") this.emit({ type: "program-scene", scene: data?.name ?? String(data?.id ?? "") });
      else if (name === "sceneAdded" || name === "sceneRemoved") this.emit({ type: "scenes-changed" });
      else if (name === "streamingStatusChange") this.emit({ type: "stream", active: data === "live" || data === "reconnecting", state: String(data) });
      else if (name === "recordingStatusChange") this.emit({ type: "record", active: data === "recording", state: String(data) });
      else if (name === "replayBufferStatusChange") this.emit({ type: "replay", active: data === "running", state: String(data) });
      return;
    }
    const entry = msg?.id != null ? this.pending.get(String(msg.id)) : undefined;
    if (!entry) return;
    this.pending.delete(String(msg.id));
    clearTimeout(entry.timer);
    if (msg.error) entry.reject(new BroadcastError("provider", msg.error.message ?? "Streamlabs request failed"));
    else entry.resolve(result);
  }

  /** One JSON-RPC call; resolves on the app's response. */
  call<T = any>(resource: string, method: string, args: unknown[] = []): Promise<T> {
    const ws = this.ws;
    if (!ws || ws.readyState !== OPEN) return Promise.reject(new BroadcastError("not-connected", "Streamlabs Desktop is not connected."));
    const id = `ss-${++this.seq}`;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) reject(new BroadcastError("timeout", `Streamlabs did not answer ${resource}.${method}.`));
      }, 6000);
      this.pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ jsonrpc: "2.0", id, method, params: { resource, args } }) + "\n");
    });
  }

  private emit(e: Parameters<BroadcastEventListener>[0]) {
    this.listeners.forEach((l) => l(e));
  }
  private rejectAll(err: Error) {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }
  private teardown() {
    this.purposeful = true;
    const ws = this.ws;
    this.ws = null;
    this.rejectAll(new BroadcastError("not-connected", "Disconnected."));
    if (ws) {
      try {
        ws.close(1000);
      } catch {
        /* noop */
      }
      ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null;
      this.emit({ type: "closed", code: 1000, reason: "client disconnect", expected: true });
    }
  }

  async disconnect() {
    this.teardown();
  }
  subscribe(listener: BroadcastEventListener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async getVersion(): Promise<ProviderVersion> {
    // The Remote Control API exposes no version request.
    return { provider: "Streamlabs Desktop", protocolVersion: "Remote Control API (JSON-RPC 2.0)" };
  }

  async getCapabilities(): Promise<BroadcastCapabilities> {
    if (!this.ws) return { ...NO_CAPABILITIES };
    // Only what the Remote Control API documents. No stats, Studio Mode control or volume read.
    return { ...NO_CAPABILITIES, scenes: true, setScene: true, streaming: true, recording: true, replayBuffer: true, createScene: true, events: true };
  }

  async getScenes(): Promise<BroadcastScene[]> {
    const list = await this.call<any[]>("ScenesService", "getScenes");
    this.scenes = (list ?? []).map((s) => ({ id: String(s.id), name: String(s.name) }));
    return this.scenes;
  }

  async getStatus(): Promise<BroadcastStatus> {
    const [model, activeId] = await Promise.all([this.call<any>("StreamingService", "getModel"), this.call<string>("ScenesService", "activeSceneId").catch(() => null)]);
    if (!this.scenes.length) await this.getScenes().catch(() => []);
    return {
      ...UNKNOWN_STATUS,
      streaming: model?.streamingStatus ? model.streamingStatus === "live" || model.streamingStatus === "reconnecting" : null,
      streamReconnecting: model?.streamingStatus ? model.streamingStatus === "reconnecting" : null,
      recording: model?.recordingStatus ? model.recordingStatus === "recording" : null,
      replayBuffer: model?.replayBufferStatus ? model.replayBufferStatus === "running" : null,
      programScene: activeId ? this.scenes.find((s) => s.id === activeId)?.name ?? activeId : null,
    };
  }

  private async model() {
    return this.call<any>("StreamingService", "getModel");
  }

  async setScene(sceneId: string) {
    const id = this.scenes.find((s) => s.id === sceneId || s.name === sceneId)?.id ?? sceneId;
    await this.call("ScenesService", "makeSceneActive", [id]);
  }
  // Streamlabs only exposes toggles; check real state first so a toggle can never invert intent.
  async startStreaming() {
    const m = await this.model();
    if (m?.streamingStatus !== "offline") throw new BroadcastError("provider", `Stream is "${m?.streamingStatus}", not offline; not toggling.`);
    await this.call("StreamingService", "toggleStreaming");
  }
  async stopStreaming() {
    const m = await this.model();
    if (m?.streamingStatus !== "live" && m?.streamingStatus !== "reconnecting") throw new BroadcastError("provider", `Stream is "${m?.streamingStatus}", not live; not toggling.`);
    await this.call("StreamingService", "toggleStreaming");
  }
  async startRecording() {
    const m = await this.model();
    if (m?.recordingStatus !== "offline") throw new BroadcastError("provider", `Recording is "${m?.recordingStatus}", not offline; not toggling.`);
    await this.call("StreamingService", "toggleRecording");
  }
  async stopRecording() {
    const m = await this.model();
    if (m?.recordingStatus !== "recording") throw new BroadcastError("provider", `Recording is "${m?.recordingStatus}"; not toggling.`);
    await this.call("StreamingService", "toggleRecording");
  }
  async saveReplay() {
    await this.call("StreamingService", "saveReplay");
  }
  async createScene(name: string) {
    await this.call("ScenesService", "createScene", [name]);
  }
}

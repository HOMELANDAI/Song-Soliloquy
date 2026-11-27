// OBS Studio adapter — OBS WebSocket v5 (rpcVersion 1), native WebSocket, no
// dependency. Ported from the earlier obsClient with per-instance state,
// version + capability discovery, auth-failure detection, timeouts and events.
import {
  BroadcastError, NO_CAPABILITIES, OPEN, UNKNOWN_STATUS, browserSocketFactory,
  type BroadcastCapabilities, type BroadcastEventListener, type BroadcastInput, type BroadcastProvider, type BroadcastScene,
  type BroadcastStats, type BroadcastStatus, type ConnectionConfig, type ProviderVersion, type SocketFactory, type SocketLike,
} from "./types";

const OP = { Hello: 0, Identify: 1, Identified: 2, Event: 5, Request: 6, RequestResponse: 7 } as const;
// General | Scenes | Inputs | Outputs | Ui (StudioModeStateChanged)
const EVENT_SUBSCRIPTIONS = 1 | 4 | 8 | 64 | 1024;
/** WebSocketCloseCode values from the obs-websocket v5 protocol. */
export const OBS_CLOSE = { AuthenticationFailed: 4009, UnsupportedRpcVersion: 4010, NotIdentified: 4007 } as const;

async function sha256b64(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return btoa(String.fromCharCode(...new Uint8Array(buf)));
}
/** Base64(SHA256(Base64(SHA256(password + salt)) + challenge)) — obs-websocket v5 auth. */
export async function obsAuthString(password: string, salt: string, challenge: string) {
  return sha256b64((await sha256b64(password + salt)) + challenge);
}

export class OBSAdapter implements BroadcastProvider {
  readonly id = "obs" as const;
  readonly label = "OBS Studio";
  private ws: SocketLike | null = null;
  private pending = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private listeners = new Set<BroadcastEventListener>();
  private seq = 0;
  private closingOnPurpose = false;
  private hello: { obsWebSocketVersion?: string; rpcVersion?: number } = {};
  private version: (ProviderVersion & { availableRequests: string[] }) | null = null;
  private requestTimeoutMs = 5000;

  constructor(private socketFactory: SocketFactory = browserSocketFactory) {}

  connect(config: ConnectionConfig): Promise<void> {
    if (this.ws) this.teardown(true);
    this.closingOnPurpose = false;
    const url = `ws://${config.host}:${config.port}`;
    const timeoutMs = config.timeoutMs ?? 8000;
    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const fail = (e: BroadcastError) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.teardown(true);
        reject(e);
      };
      const timer = setTimeout(() => fail(new BroadcastError("timeout", `No response from OBS at ${url} within ${timeoutMs / 1000}s.`)), timeoutMs);
      let ws: SocketLike;
      try {
        ws = this.socketFactory(url);
      } catch (e) {
        return fail(new BroadcastError("blocked", `The browser refused to open ${url}: ${String((e as Error)?.message ?? e)}`));
      }
      this.ws = ws;
      ws.onerror = () => {
        if (!settled) fail(new BroadcastError("unreachable", `Could not reach OBS at ${url}. Is OBS running with the WebSocket server enabled?`));
      };
      ws.onclose = (ev) => {
        if (!settled) {
          if (ev.code === OBS_CLOSE.AuthenticationFailed) return fail(new BroadcastError("auth", "OBS rejected the password (authentication failed)."));
          if (ev.code === OBS_CLOSE.UnsupportedRpcVersion) return fail(new BroadcastError("provider", "OBS WebSocket does not support RPC version 1 (requires obs-websocket 5.x)."));
          return fail(new BroadcastError("unreachable", `Connection to ${url} closed (${ev.code}${ev.reason ? `: ${ev.reason}` : ""}).`));
        }
        const expected = this.closingOnPurpose;
        this.ws = null;
        this.rejectAll(new BroadcastError("not-connected", "Connection to OBS closed."));
        this.emit({ type: "closed", code: ev.code, reason: ev.reason, expected });
      };
      ws.onmessage = async (ev) => {
        let msg: any;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        const { op, d } = msg ?? {};
        if (op === OP.Hello) {
          this.hello = { obsWebSocketVersion: d?.obsWebSocketVersion, rpcVersion: d?.rpcVersion };
          const identify: any = { rpcVersion: 1, eventSubscriptions: EVENT_SUBSCRIPTIONS };
          if (d?.authentication) {
            if (!config.secret) return fail(new BroadcastError("auth", "OBS requires a password. Enter the WebSocket server password."));
            identify.authentication = await obsAuthString(config.secret, d.authentication.salt, d.authentication.challenge);
          }
          ws.send(JSON.stringify({ op: OP.Identify, d: identify }));
        } else if (op === OP.Identified) {
          try {
            const v = await this.request("GetVersion");
            this.version = {
              provider: "OBS Studio",
              providerVersion: v.obsVersion,
              protocolVersion: v.obsWebSocketVersion ?? this.hello.obsWebSocketVersion,
              rpcVersion: v.rpcVersion ?? d?.negotiatedRpcVersion,
              platform: v.platformDescription ?? v.platform,
              availableRequests: Array.isArray(v.availableRequests) ? v.availableRequests : [],
            };
          } catch {
            this.version = { provider: "OBS Studio", protocolVersion: this.hello.obsWebSocketVersion, rpcVersion: d?.negotiatedRpcVersion, availableRequests: [] };
          }
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve();
          }
        } else if (op === OP.RequestResponse) {
          const entry = this.pending.get(d?.requestId);
          if (!entry) return;
          this.pending.delete(d.requestId);
          clearTimeout(entry.timer);
          if (d.requestStatus?.result) entry.resolve(d.responseData ?? {});
          else entry.reject(new BroadcastError("provider", d.requestStatus?.comment || `OBS rejected ${d.requestType} (code ${d.requestStatus?.code}).`));
        } else if (op === OP.Event) {
          this.onEvent(d?.eventType, d?.eventData ?? {});
        }
      };
    });
  }

  async disconnect() {
    this.teardown(true);
  }

  private teardown(purposeful: boolean) {
    this.closingOnPurpose = purposeful;
    const ws = this.ws;
    this.ws = null;
    this.rejectAll(new BroadcastError("not-connected", "Disconnected."));
    if (ws) {
      try {
        ws.close(1000, "client disconnect");
      } catch {
        /* already closed */
      }
      if (purposeful) this.emit({ type: "closed", code: 1000, reason: "client disconnect", expected: true });
      ws.onmessage = ws.onclose = ws.onerror = ws.onopen = null;
    }
  }

  private rejectAll(err: Error) {
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }

  private emit(e: Parameters<BroadcastEventListener>[0]) {
    this.listeners.forEach((l) => l(e));
  }

  subscribe(listener: BroadcastEventListener) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  /** Send one request; resolves only on OBS's acknowledgement. */
  request<T = any>(requestType: string, requestData?: Record<string, unknown>): Promise<T> {
    const ws = this.ws;
    if (!ws || ws.readyState !== OPEN) return Promise.reject(new BroadcastError("not-connected", "OBS is not connected."));
    const requestId = `ss-${++this.seq}`;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.pending.delete(requestId)) reject(new BroadcastError("timeout", `OBS did not answer ${requestType} within ${this.requestTimeoutMs / 1000}s.`));
      }, this.requestTimeoutMs);
      this.pending.set(requestId, { resolve, reject, timer });
      ws.send(JSON.stringify({ op: OP.Request, d: { requestType, requestId, requestData } }));
    });
  }

  private onEvent(type: string, data: any) {
    switch (type) {
      case "CurrentProgramSceneChanged": return this.emit({ type: "program-scene", scene: data.sceneName });
      case "CurrentPreviewSceneChanged": return this.emit({ type: "preview-scene", scene: data.sceneName ?? null });
      case "StudioModeStateChanged": return this.emit({ type: "studio-mode", enabled: !!data.studioModeEnabled });
      case "SceneListChanged":
      case "SceneCreated":
      case "SceneRemoved":
      case "SceneNameChanged": return this.emit({ type: "scenes-changed" });
      case "StreamStateChanged": return this.emit({ type: "stream", active: !!data.outputActive, state: data.outputState });
      case "RecordStateChanged": return this.emit({ type: "record", active: !!data.outputActive, state: data.outputState });
      case "ReplayBufferStateChanged": return this.emit({ type: "replay", active: !!data.outputActive, state: data.outputState });
      case "InputMuteStateChanged": return this.emit({ type: "input-mute", input: data.inputName, muted: !!data.inputMuted });
      case "ExitStarted": return this.emit({ type: "closed", code: 1001, reason: "OBS is shutting down", expected: false });
    }
  }

  private has(req: string) {
    const list = this.version?.availableRequests ?? [];
    return list.length === 0 ? true : list.includes(req);
  }

  async getVersion(): Promise<ProviderVersion> {
    if (!this.version) throw new BroadcastError("not-connected", "OBS is not connected.");
    const { availableRequests: _omit, ...v } = this.version;
    void _omit;
    return v;
  }

  async getCapabilities(): Promise<BroadcastCapabilities> {
    if (!this.ws) return { ...NO_CAPABILITIES };
    return {
      scenes: this.has("GetSceneList"),
      setScene: this.has("SetCurrentProgramScene"),
      previewScene: this.has("SetCurrentPreviewScene"),
      studioMode: this.has("GetStudioModeEnabled"),
      transition: this.has("TriggerStudioModeTransition"),
      streaming: this.has("StartStream") && this.has("StopStream"),
      recording: this.has("StartRecord") && this.has("StopRecord"),
      replayBuffer: this.has("SaveReplayBuffer"),
      stats: this.has("GetStats"),
      inputs: this.has("GetInputList"),
      audioMute: this.has("SetInputMute"),
      createScene: this.has("CreateScene"),
      events: true,
    };
  }

  async getStatus(): Promise<BroadcastStatus> {
    const s: BroadcastStatus = { ...UNKNOWN_STATUS };
    const [stream, record, program, studio, replay] = await Promise.allSettled([
      this.request("GetStreamStatus"),
      this.request("GetRecordStatus"),
      this.request("GetCurrentProgramScene"),
      this.request("GetStudioModeEnabled"),
      this.request("GetReplayBufferStatus"),
    ]);
    if (stream.status === "fulfilled") {
      s.streaming = !!stream.value.outputActive;
      s.streamReconnecting = !!stream.value.outputReconnecting;
      s.streamTimecode = stream.value.outputTimecode ?? null;
      s.streamBytes = typeof stream.value.outputBytes === "number" ? stream.value.outputBytes : null;
    }
    if (record.status === "fulfilled") {
      s.recording = !!record.value.outputActive;
      s.recordTimecode = record.value.outputTimecode ?? null;
    }
    if (program.status === "fulfilled") s.programScene = program.value.currentProgramSceneName ?? program.value.sceneName ?? null;
    if (studio.status === "fulfilled") {
      s.studioMode = !!studio.value.studioModeEnabled;
      if (s.studioMode) {
        try {
          const p = await this.request("GetCurrentPreviewScene");
          s.previewScene = p.currentPreviewSceneName ?? p.sceneName ?? null;
        } catch {
          s.previewScene = null;
        }
      }
    }
    // GetReplayBufferStatus fails when the replay buffer is not configured — leave unknown.
    if (replay.status === "fulfilled") s.replayBuffer = !!replay.value.outputActive;
    if (stream.status === "rejected" && record.status === "rejected" && program.status === "rejected") throw stream.reason;
    return s;
  }

  async getScenes(): Promise<BroadcastScene[]> {
    const { scenes } = await this.request("GetSceneList");
    // OBS lists scenes bottom-up (sceneIndex); present them in UI order.
    return [...(scenes ?? [])]
      .sort((a: any, b: any) => b.sceneIndex - a.sceneIndex)
      .map((x: any) => ({ id: x.sceneUuid ?? x.sceneName, name: x.sceneName }));
  }

  private sceneArg(sceneId: string) {
    // Scene ids are UUIDs when OBS supplies them (30.x+), otherwise names.
    return /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(sceneId) ? { sceneUuid: sceneId } : { sceneName: sceneId };
  }

  async setScene(sceneId: string) {
    await this.request("SetCurrentProgramScene", this.sceneArg(sceneId));
  }
  async setPreviewScene(sceneId: string) {
    await this.request("SetCurrentPreviewScene", this.sceneArg(sceneId));
  }
  async triggerTransition() {
    await this.request("TriggerStudioModeTransition");
  }
  async startStreaming() {
    await this.request("StartStream");
  }
  async stopStreaming() {
    await this.request("StopStream");
  }
  async startRecording() {
    await this.request("StartRecord");
  }
  async stopRecording() {
    await this.request("StopRecord");
  }
  async saveReplay() {
    await this.request("SaveReplayBuffer");
  }
  async createScene(name: string) {
    await this.request("CreateScene", { sceneName: name });
  }

  async getStats(): Promise<BroadcastStats> {
    const s = await this.request("GetStats");
    const n = (v: unknown) => (typeof v === "number" ? v : null);
    return {
      cpuUsage: n(s.cpuUsage),
      activeFps: n(s.activeFps),
      averageFrameRenderTime: n(s.averageFrameRenderTime),
      renderSkippedFrames: n(s.renderSkippedFrames),
      renderTotalFrames: n(s.renderTotalFrames),
      outputSkippedFrames: n(s.outputSkippedFrames),
      outputTotalFrames: n(s.outputTotalFrames),
    };
  }

  async getInputs(): Promise<BroadcastInput[]> {
    const { inputs } = await this.request("GetInputList");
    const out: BroadcastInput[] = [];
    for (const i of inputs ?? []) {
      const name = i.inputName as string;
      // GetInputMute/GetInputVolume fail for inputs without audio; those stay unknown.
      const [mute, vol] = await Promise.allSettled([this.request("GetInputMute", { inputName: name }), this.request("GetInputVolume", { inputName: name })]);
      if (mute.status === "rejected" && vol.status === "rejected") continue;
      out.push({
        name,
        kind: i.inputKind ?? i.unversionedInputKind ?? "",
        muted: mute.status === "fulfilled" ? !!mute.value.inputMuted : null,
        volumeDb: vol.status === "fulfilled" && typeof vol.value.inputVolumeDb === "number" ? vol.value.inputVolumeDb : null,
      });
    }
    return out;
  }

  async setInputMute(input: string, muted: boolean) {
    await this.request("SetInputMute", { inputName: input, inputMuted: muted });
  }
}

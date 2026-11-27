// Provider clients for the bridge (Node). Protocols match the Live Studio adapters:
//  - OBS Studio: obs-websocket v5 (rpcVersion 1), auth = b64(sha256(b64(sha256(pw+salt))+challenge)).
//  - Streamlabs Desktop: Remote Control API — SockJS raw websocket at /api/websocket,
//    newline-delimited JSON-RPC 2.0, TcpServerService.auth(token).
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import WebSocket from "ws";

const b64sha = (s) => createHash("sha256").update(s).digest("base64");
export const obsAuth = (pw, salt, challenge) => b64sha(b64sha(pw + salt) + challenge);

export class ProviderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const NONE = { scenes: false, setScene: false, previewScene: false, studioMode: false, transition: false, streaming: false, recording: false, replayBuffer: false, stats: false, inputs: false, audioMute: false, createScene: false, events: false };
const UNKNOWN = { streaming: null, streamReconnecting: null, streamTimecode: null, streamBytes: null, recording: null, recordTimecode: null, replayBuffer: null, programScene: null, previewScene: null, studioMode: null };

class BaseClient extends EventEmitter {
  constructor(opts) { super(); this.opts = opts; this.ws = null; this.seq = 0; this.pending = new Map(); this.connected = false; }
  rejectAll(err) { for (const [, p] of this.pending) { clearTimeout(p.t); p.reject(err); } this.pending.clear(); }
  close() { this.purposeful = true; try { this.ws?.close(1000); } catch {} this.ws = null; this.connected = false; this.rejectAll(new ProviderError("not-connected", "Disconnected")); }
  track(id, resolve, reject, label) {
    const t = setTimeout(() => { if (this.pending.delete(id)) reject(new ProviderError("timeout", `${label} timed out`)); }, this.opts.requestTimeoutMs ?? 6000);
    this.pending.set(id, { resolve, reject, t });
  }
}

export class OBSClient extends BaseClient {
  label = "OBS Studio";
  connect() {
    const { host, port, password, connectTimeoutMs = 8000 } = this.opts;
    this.purposeful = false;
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (e) => { if (settled) return; settled = true; clearTimeout(timer); try { ws.close(); } catch {} reject(e); };
      const timer = setTimeout(() => fail(new ProviderError("timeout", `OBS did not answer at ws://${host}:${port}`)), connectTimeoutMs);
      const ws = new WebSocket(`ws://${host}:${port}`);
      this.ws = ws;
      ws.on("error", (e) => fail(new ProviderError("unreachable", `Cannot reach OBS: ${e.message}`)));
      ws.on("close", (code, reason) => {
        if (!settled) return fail(new ProviderError(code === 4009 ? "auth" : "unreachable", code === 4009 ? "OBS authentication failed" : `OBS closed (${code})`));
        this.connected = false; this.ws = null;
        this.rejectAll(new ProviderError("not-connected", "OBS connection closed"));
        this.emit("event", { type: "closed", code, reason: String(reason), expected: !!this.purposeful });
      });
      ws.on("message", async (raw) => {
        let m; try { m = JSON.parse(String(raw)); } catch { return; }
        if (m.op === 0) {
          const d = { rpcVersion: 1, eventSubscriptions: 1 | 4 | 8 | 64 | 1024 };
          if (m.d?.authentication) {
            if (!password) return fail(new ProviderError("auth", "OBS requires a password: set OBS_PASSWORD"));
            d.authentication = obsAuth(password, m.d.authentication.salt, m.d.authentication.challenge);
          }
          ws.send(JSON.stringify({ op: 1, d }));
        } else if (m.op === 2) {
          this.connected = true;
          try { const v = await this.request("GetVersion"); this.version = { provider: "OBS Studio", providerVersion: v.obsVersion, protocolVersion: v.obsWebSocketVersion, rpcVersion: v.rpcVersion, platform: v.platformDescription }; this.available = v.availableRequests ?? []; }
          catch { this.version = { provider: "OBS Studio" }; this.available = []; }
          if (!settled) { settled = true; clearTimeout(timer); resolve(); }
        } else if (m.op === 7) {
          const p = this.pending.get(m.d.requestId); if (!p) return;
          this.pending.delete(m.d.requestId); clearTimeout(p.t);
          m.d.requestStatus?.result ? p.resolve(m.d.responseData ?? {}) : p.reject(new ProviderError("provider", m.d.requestStatus?.comment || `OBS rejected ${m.d.requestType}`));
        } else if (m.op === 5) this.onEvent(m.d.eventType, m.d.eventData ?? {});
      });
    });
  }
  request(type, data) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return Promise.reject(new ProviderError("not-connected", "OBS not connected"));
    const id = `br-${++this.seq}`;
    return new Promise((resolve, reject) => { this.track(id, resolve, reject, type); this.ws.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: id, requestData: data } })); });
  }
  onEvent(t, d) {
    const map = {
      CurrentProgramSceneChanged: () => ({ type: "program-scene", scene: d.sceneName }),
      CurrentPreviewSceneChanged: () => ({ type: "preview-scene", scene: d.sceneName }),
      StudioModeStateChanged: () => ({ type: "studio-mode", enabled: !!d.studioModeEnabled }),
      SceneListChanged: () => ({ type: "scenes-changed" }), SceneCreated: () => ({ type: "scenes-changed" }), SceneRemoved: () => ({ type: "scenes-changed" }),
      StreamStateChanged: () => ({ type: "stream", active: !!d.outputActive, state: d.outputState }),
      RecordStateChanged: () => ({ type: "record", active: !!d.outputActive, state: d.outputState }),
      ReplayBufferStateChanged: () => ({ type: "replay", active: !!d.outputActive, state: d.outputState }),
      InputMuteStateChanged: () => ({ type: "input-mute", input: d.inputName, muted: !!d.inputMuted }),
    };
    if (map[t]) this.emit("event", map[t]());
  }
  has(r) { return !this.available?.length || this.available.includes(r); }
  getCapabilities() {
    if (!this.connected) return { ...NONE };
    return { scenes: this.has("GetSceneList"), setScene: this.has("SetCurrentProgramScene"), previewScene: this.has("SetCurrentPreviewScene"), studioMode: this.has("GetStudioModeEnabled"), transition: this.has("TriggerStudioModeTransition"), streaming: this.has("StartStream"), recording: this.has("StartRecord"), replayBuffer: this.has("SaveReplayBuffer"), stats: this.has("GetStats"), inputs: this.has("GetInputList"), audioMute: this.has("SetInputMute"), createScene: this.has("CreateScene"), events: true };
  }
  async getStatus() {
    const s = { ...UNKNOWN };
    const [st, rec, prog, studio, rb] = await Promise.allSettled(["GetStreamStatus", "GetRecordStatus", "GetCurrentProgramScene", "GetStudioModeEnabled", "GetReplayBufferStatus"].map((r) => this.request(r)));
    if (st.status === "fulfilled") Object.assign(s, { streaming: !!st.value.outputActive, streamReconnecting: !!st.value.outputReconnecting, streamTimecode: st.value.outputTimecode ?? null, streamBytes: st.value.outputBytes ?? null });
    if (rec.status === "fulfilled") Object.assign(s, { recording: !!rec.value.outputActive, recordTimecode: rec.value.outputTimecode ?? null });
    if (prog.status === "fulfilled") s.programScene = prog.value.currentProgramSceneName ?? null;
    if (studio.status === "fulfilled") { s.studioMode = !!studio.value.studioModeEnabled; if (s.studioMode) s.previewScene = (await this.request("GetCurrentPreviewScene").catch(() => ({}))).currentPreviewSceneName ?? null; }
    if (rb.status === "fulfilled") s.replayBuffer = !!rb.value.outputActive;
    return s;
  }
  async getScenes() { const { scenes } = await this.request("GetSceneList"); return [...scenes].sort((a, b) => b.sceneIndex - a.sceneIndex).map((x) => ({ id: x.sceneUuid ?? x.sceneName, name: x.sceneName })); }
  arg(id) { return /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id) ? { sceneUuid: id } : { sceneName: id }; }
  setScene(id) { return this.request("SetCurrentProgramScene", this.arg(id)).then(() => undefined); }
  setPreviewScene(id) { return this.request("SetCurrentPreviewScene", this.arg(id)).then(() => undefined); }
  triggerTransition() { return this.request("TriggerStudioModeTransition").then(() => undefined); }
  startStreaming() { return this.request("StartStream").then(() => undefined); }
  stopStreaming() { return this.request("StopStream").then(() => undefined); }
  startRecording() { return this.request("StartRecord").then(() => undefined); }
  stopRecording() { return this.request("StopRecord").then(() => undefined); }
  saveReplay() { return this.request("SaveReplayBuffer").then(() => undefined); }
  createScene(name) { return this.request("CreateScene", { sceneName: String(name) }).then(() => undefined); }
  async getStats() { const s = await this.request("GetStats"); return { cpuUsage: s.cpuUsage ?? null, activeFps: s.activeFps ?? null, averageFrameRenderTime: s.averageFrameRenderTime ?? null, renderSkippedFrames: s.renderSkippedFrames ?? null, renderTotalFrames: s.renderTotalFrames ?? null, outputSkippedFrames: s.outputSkippedFrames ?? null, outputTotalFrames: s.outputTotalFrames ?? null }; }
  async getInputs() {
    const { inputs } = await this.request("GetInputList"); const out = [];
    for (const i of inputs ?? []) {
      const [m, v] = await Promise.allSettled([this.request("GetInputMute", { inputName: i.inputName }), this.request("GetInputVolume", { inputName: i.inputName })]);
      if (m.status === "rejected" && v.status === "rejected") continue;
      out.push({ name: i.inputName, kind: i.inputKind ?? "", muted: m.status === "fulfilled" ? !!m.value.inputMuted : null, volumeDb: v.status === "fulfilled" ? v.value.inputVolumeDb ?? null : null });
    }
    return out;
  }
  setInputMute(input, muted) { return this.request("SetInputMute", { inputName: String(input), inputMuted: !!muted }).then(() => undefined); }
}

export class StreamlabsClient extends BaseClient {
  label = "Streamlabs Desktop";
  connect() {
    const { host, port, token, connectTimeoutMs = 8000 } = this.opts;
    this.purposeful = false;
    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (e) => { if (settled) return; settled = true; clearTimeout(timer); try { ws.close(); } catch {} reject(e); };
      const timer = setTimeout(() => fail(new ProviderError("timeout", "Streamlabs Desktop did not answer")), connectTimeoutMs);
      if (!token) return fail(new ProviderError("auth", "Set STREAMLABS_TOKEN (Settings → Remote Control)"));
      const ws = new WebSocket(`ws://${host}:${port}/api/websocket`);
      this.ws = ws;
      ws.on("error", (e) => fail(new ProviderError("unreachable", `Cannot reach Streamlabs Desktop: ${e.message}`)));
      ws.on("close", (code) => {
        if (!settled) return fail(new ProviderError("unreachable", `Streamlabs closed (${code})`));
        this.connected = false; this.ws = null; this.rejectAll(new ProviderError("not-connected", "closed"));
        this.emit("event", { type: "closed", code, expected: !!this.purposeful });
      });
      ws.on("message", (raw) => { for (const line of String(raw).split("\n")) if (line.trim()) this.onMessage(line); });
      ws.on("open", async () => {
        try { await this.call("TcpServerService", "auth", [token]); } catch (e) { return fail(new ProviderError("auth", `Token rejected: ${e.message}`)); }
        await Promise.allSettled([["ScenesService", "sceneSwitched"], ["ScenesService", "sceneAdded"], ["ScenesService", "sceneRemoved"], ["StreamingService", "streamingStatusChange"], ["StreamingService", "recordingStatusChange"], ["StreamingService", "replayBufferStatusChange"]].map(([r, m]) => this.call(r, m)));
        this.connected = true; this.version = { provider: "Streamlabs Desktop", protocolVersion: "Remote Control API (JSON-RPC 2.0)" };
        if (!settled) { settled = true; clearTimeout(timer); resolve(); }
      });
    });
  }
  onMessage(line) {
    let m; try { m = JSON.parse(line); } catch { return; }
    const r = m.result;
    if (r?._type === "EVENT" && r.emitter === "STREAM") {
      const n = String(r.resourceId).split(".")[1]; const d = r.data;
      if (n === "sceneSwitched") this.emit("event", { type: "program-scene", scene: d?.name });
      else if (n === "sceneAdded" || n === "sceneRemoved") this.emit("event", { type: "scenes-changed" });
      else if (n === "streamingStatusChange") this.emit("event", { type: "stream", active: d === "live" || d === "reconnecting", state: d });
      else if (n === "recordingStatusChange") this.emit("event", { type: "record", active: d === "recording", state: d });
      else if (n === "replayBufferStatusChange") this.emit("event", { type: "replay", active: d === "running", state: d });
      return;
    }
    const p = this.pending.get(String(m.id)); if (!p) return;
    this.pending.delete(String(m.id)); clearTimeout(p.t);
    m.error ? p.reject(new ProviderError("provider", m.error.message)) : p.resolve(r);
  }
  call(resource, method, args = []) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return Promise.reject(new ProviderError("not-connected", "Streamlabs not connected"));
    const id = `br-${++this.seq}`;
    return new Promise((resolve, reject) => { this.track(id, resolve, reject, `${resource}.${method}`); this.ws.send(JSON.stringify({ jsonrpc: "2.0", id, method, params: { resource, args } }) + "\n"); });
  }
  getCapabilities() { return this.connected ? { ...NONE, scenes: true, setScene: true, streaming: true, recording: true, replayBuffer: true, createScene: true, events: true } : { ...NONE }; }
  async getScenes() { this.scenes = ((await this.call("ScenesService", "getScenes")) ?? []).map((s) => ({ id: String(s.id), name: String(s.name) })); return this.scenes; }
  async getStatus() {
    const [m, active] = await Promise.all([this.call("StreamingService", "getModel"), this.call("ScenesService", "activeSceneId").catch(() => null)]);
    if (!this.scenes) await this.getScenes().catch(() => []);
    return { ...UNKNOWN, streaming: m?.streamingStatus ? ["live", "reconnecting"].includes(m.streamingStatus) : null, streamReconnecting: m?.streamingStatus ? m.streamingStatus === "reconnecting" : null, recording: m?.recordingStatus ? m.recordingStatus === "recording" : null, replayBuffer: m?.replayBufferStatus ? m.replayBufferStatus === "running" : null, programScene: active ? this.scenes?.find((s) => s.id === active)?.name ?? active : null };
  }
  async setScene(id) { const s = this.scenes?.find((x) => x.id === id || x.name === id); await this.call("ScenesService", "makeSceneActive", [s?.id ?? id]); }
  async toggleIf(field, allowed, method) { const m = await this.call("StreamingService", "getModel"); if (!allowed.includes(m?.[field])) throw new ProviderError("provider", `${field} is "${m?.[field]}"; not toggling`); await this.call("StreamingService", method); }
  startStreaming() { return this.toggleIf("streamingStatus", ["offline"], "toggleStreaming"); }
  stopStreaming() { return this.toggleIf("streamingStatus", ["live", "reconnecting"], "toggleStreaming"); }
  startRecording() { return this.toggleIf("recordingStatus", ["offline"], "toggleRecording"); }
  stopRecording() { return this.toggleIf("recordingStatus", ["recording"], "toggleRecording"); }
  saveReplay() { return this.call("StreamingService", "saveReplay").then(() => undefined); }
  createScene(name) { return this.call("ScenesService", "createScene", [String(name)]).then(() => undefined); }
}

import { BridgeAdapter } from "./bridgeAdapter";
import { OBSAdapter } from "./obsAdapter";
import { RehearsalAdapter } from "./rehearsalAdapter";
import { StreamlabsAdapter } from "./streamlabsAdapter";
import {
  BroadcastError, NO_CAPABILITIES, UNKNOWN_STATUS,
  type BroadcastCapabilities, type BroadcastEvent, type BroadcastInput, type BroadcastProvider, type BroadcastScene, type BroadcastStats,
  type BroadcastStatus, type ConnectionConfig, type ProviderId, type ProviderVersion, type SocketFactory,
} from "./types";

export type ConnectionState = "idle" | "connecting" | "connected" | "reconnecting" | "auth-failed" | "error" | "disconnected";

export interface DiagnosticEntry {
  at: string;
  level: "info" | "warn" | "error";
  message: string;
}

export interface ControllerState {
  provider: ProviderId;
  connection: ConnectionState;
  error: string | null;
  version: ProviderVersion | null;
  capabilities: BroadcastCapabilities;
  status: BroadcastStatus;
  scenes: BroadcastScene[];
  stats: BroadcastStats | null;
  /** Derived from successive GetStreamStatus byte counts (kbps). */
  bitrateKbps: number | null;
  inputs: BroadcastInput[];
  latencyMs: number | null;
  lastContactAt: string | null;
  reconnect: { attempt: number; max: number; nextAt: number | null } | null;
  pending: Record<string, boolean>;
  diagnostics: DiagnosticEntry[];
  /** Rehearsal: streaming is blocked regardless of provider. */
  rehearsal: boolean;
}

export const RECONNECT = { baseMs: 1000, maxMs: 30000, maxAttempts: 6 };

const initial = (provider: ProviderId = "obs"): ControllerState => ({
  provider,
  connection: "idle",
  error: null,
  version: null,
  capabilities: { ...NO_CAPABILITIES },
  status: { ...UNKNOWN_STATUS },
  scenes: [],
  stats: null,
  bitrateKbps: null,
  inputs: [],
  latencyMs: null,
  lastContactAt: null,
  reconnect: null,
  pending: {},
  diagnostics: [],
  rehearsal: false,
});

/** Never let a secret reach diagnostics. */
function scrub(text: string, secrets: (string | undefined)[]) {
  let out = text;
  for (const s of secrets) if (s && s.length >= 3) out = out.split(s).join("•••");
  return out;
}

export function createAdapter(id: ProviderId, socketFactory?: SocketFactory): BroadcastProvider {
  switch (id) {
    case "obs": return new OBSAdapter(socketFactory);
    case "streamlabs": return new StreamlabsAdapter(socketFactory);
    case "bridge": return new BridgeAdapter(socketFactory);
    case "rehearsal": return new RehearsalAdapter();
  }
}

/**
 * One active provider at a time. Commands resolve only on provider
 * acknowledgement and are followed by a status refresh; nothing is marked live
 * from a button click. Reconnect uses capped exponential backoff and never
 * repeats stream/record commands — it re-queries the real state instead.
 */
export class BroadcastController {
  state: ControllerState = initial();
  private adapter: BroadcastProvider | null = null;
  private unsub: (() => void) | null = null;
  private config: ConnectionConfig | null = null;
  private listeners = new Set<(s: ControllerState) => void>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private lastBytes: { bytes: number; at: number } | null = null;
  private generation = 0;

  constructor(private opts: { socketFactory?: SocketFactory; pollMs?: number; adapterFactory?: (id: ProviderId) => BroadcastProvider } = {}) {}

  get provider() {
    return this.adapter;
  }

  onChange(l: (s: ControllerState) => void) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }

  private set(patch: Partial<ControllerState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l(this.state));
  }

  log(level: DiagnosticEntry["level"], message: string) {
    const entry = { at: new Date().toISOString(), level, message: scrub(message, [this.config?.secret, this.config?.pairingCode]) };
    this.set({ diagnostics: [entry, ...this.state.diagnostics].slice(0, 60) });
  }

  setRehearsal(on: boolean) {
    this.set({ rehearsal: on });
    this.log("info", on ? "Rehearsal mode on — streaming is blocked." : "Rehearsal mode off.");
  }

  selectProvider(id: ProviderId) {
    if (id === this.state.provider) return;
    void this.disconnect();
    this.set({ ...initial(id), rehearsal: this.state.rehearsal || id === "rehearsal", diagnostics: this.state.diagnostics });
  }

  /** Connect (or switch). Previous connection and subscriptions are always cleaned up first. */
  async connect(config: ConnectionConfig) {
    await this.cleanup();
    const gen = ++this.generation;
    this.config = config;
    const adapter = this.opts.adapterFactory ? this.opts.adapterFactory(this.state.provider) : createAdapter(this.state.provider, this.opts.socketFactory);
    this.adapter = adapter;
    this.set({ connection: this.state.reconnect ? "reconnecting" : "connecting", error: null });
    try {
      await adapter.connect(config);
      if (gen !== this.generation) return void adapter.disconnect();
      this.unsub = adapter.subscribe((e) => this.onEvent(e, gen));
      const [capabilities, version] = await Promise.all([adapter.getCapabilities(), adapter.getVersion?.().catch(() => null) ?? Promise.resolve(null)]);
      this.set({ connection: "connected", capabilities, version, reconnect: null, error: null });
      this.log("info", `Connected to ${version?.provider ?? adapter.label}${version?.providerVersion ? ` ${version.providerVersion}` : ""}${version?.protocolVersion ? ` (protocol ${version.protocolVersion})` : ""}.`);
      await this.refresh(true);
      this.startPolling(gen);
    } catch (e) {
      if (gen !== this.generation) return;
      const err = e as BroadcastError;
      this.adapter = null;
      const auth = err?.code === "auth";
      this.log(auth ? "error" : "warn", err?.message ?? String(e));
      if (this.state.reconnect && !auth) return this.scheduleReconnect();
      this.set({ connection: auth ? "auth-failed" : "error", error: err?.message ?? String(e), reconnect: null, capabilities: { ...NO_CAPABILITIES }, status: { ...UNKNOWN_STATUS } });
    }
  }

  /** Manual retry with the last configuration. */
  retry() {
    if (!this.config) return;
    this.clearReconnect();
    this.set({ reconnect: null });
    void this.connect(this.config);
  }

  private async cleanup() {
    this.clearReconnect();
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
    this.unsub?.();
    this.unsub = null;
    const a = this.adapter;
    this.adapter = null;
    this.lastBytes = null;
    if (a) await a.disconnect().catch(() => {});
  }

  async disconnect() {
    this.generation++;
    await this.cleanup();
    this.config = this.state.provider === "rehearsal" ? this.config : null;
    this.set({ connection: "disconnected", capabilities: { ...NO_CAPABILITIES }, status: { ...UNKNOWN_STATUS }, scenes: [], stats: null, inputs: [], reconnect: null, bitrateKbps: null, pending: {} });
  }

  private clearReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private scheduleReconnect() {
    const attempt = (this.state.reconnect?.attempt ?? 0) + 1;
    if (attempt > RECONNECT.maxAttempts || !this.config) {
      this.set({ connection: "error", error: "Connection lost. Automatic reconnection stopped — use Retry.", reconnect: null });
      this.log("error", "Reconnection attempts exhausted.");
      return;
    }
    const delay = Math.min(RECONNECT.maxMs, RECONNECT.baseMs * 2 ** (attempt - 1));
    this.set({ connection: "reconnecting", reconnect: { attempt, max: RECONNECT.maxAttempts, nextAt: Date.now() + delay } });
    this.log("warn", `Reconnecting (attempt ${attempt}/${RECONNECT.maxAttempts}) in ${Math.round(delay / 1000)}s.`);
    this.clearReconnect();
    const cfg = this.config;
    this.reconnectTimer = setTimeout(() => void this.connect(cfg), delay);
  }

  private onEvent(e: BroadcastEvent, gen: number) {
    if (gen !== this.generation) return;
    this.set({ lastContactAt: new Date().toISOString() });
    const s = this.state.status;
    switch (e.type) {
      case "program-scene": return this.set({ status: { ...s, programScene: e.scene } });
      case "preview-scene": return this.set({ status: { ...s, previewScene: e.scene } });
      case "studio-mode": return void this.refresh();
      case "scenes-changed": return void this.refreshScenes();
      case "stream":
      case "record":
      case "replay":
        // Transitional states are confirmed by a status read, never by the event alone.
        return void this.refresh();
      case "input-mute":
        return this.set({ inputs: this.state.inputs.map((i) => (i.name === e.input ? { ...i, muted: e.muted } : i)) });
      case "closed":
        if (e.expected) return;
        // The remote broadcast may still be running: state becomes unknown, not stopped.
        this.unsub?.();
        this.unsub = null;
        this.adapter = null;
        if (this.pollTimer) clearInterval(this.pollTimer);
        this.pollTimer = null;
        this.set({ status: { ...UNKNOWN_STATUS }, capabilities: { ...NO_CAPABILITIES }, stats: null, bitrateKbps: null, pending: {} });
        this.log("warn", `Connection closed${e.reason ? `: ${e.reason}` : ""}. Broadcast state is unknown until reconnected.`);
        this.set({ reconnect: { attempt: 0, max: RECONNECT.maxAttempts, nextAt: null } });
        return this.scheduleReconnect();
    }
  }

  private startPolling(gen: number) {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => {
      if (gen === this.generation) void this.refresh();
    }, this.opts.pollMs ?? 3000);
  }

  async refreshScenes() {
    const a = this.adapter;
    if (!a || !this.state.capabilities.scenes) return;
    try {
      this.set({ scenes: await a.getScenes() });
    } catch (e) {
      this.log("warn", `Scene list: ${(e as Error).message}`);
    }
  }

  /** Re-read the real provider state. */
  async refresh(full = false) {
    const a = this.adapter;
    if (!a) return;
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const status = await a.getStatus();
      const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
      let bitrateKbps = this.state.bitrateKbps;
      if (status.streaming && status.streamBytes !== null) {
        const now = Date.now();
        if (this.lastBytes && now > this.lastBytes.at && status.streamBytes >= this.lastBytes.bytes) {
          bitrateKbps = Math.round(((status.streamBytes - this.lastBytes.bytes) * 8) / (now - this.lastBytes.at));
        }
        this.lastBytes = { bytes: status.streamBytes, at: now };
      } else {
        bitrateKbps = null;
        this.lastBytes = null;
      }
      this.set({ status, latencyMs: Math.round(t1 - t0), lastContactAt: new Date().toISOString(), bitrateKbps });
      if (full) await this.refreshScenes();
      if (this.state.capabilities.stats && a.getStats) this.set({ stats: await a.getStats().catch(() => null) });
      if (full && this.state.capabilities.inputs && a.getInputs) this.set({ inputs: await a.getInputs().catch(() => []) });
    } catch (e) {
      this.log("warn", `Status refresh failed: ${(e as Error).message}`);
    }
  }

  /** Run one provider command: gated by capability, acknowledged, then confirmed by refresh. */
  async run(name: string, capability: keyof BroadcastCapabilities, fn: (a: BroadcastProvider) => Promise<void> | undefined) {
    const a = this.adapter;
    if (!a || this.state.connection !== "connected") throw new BroadcastError("not-connected", "Not connected to a broadcasting application.");
    if (!this.state.capabilities[capability]) throw new BroadcastError("unavailable", `${name} is not supported by ${a.label}.`);
    if (this.state.pending[name]) throw new BroadcastError("provider", `${name} is already in progress.`);
    this.set({ pending: { ...this.state.pending, [name]: true } });
    try {
      const p = fn(a);
      if (!p) throw new BroadcastError("unavailable", `${name} is not implemented by ${a.label}.`);
      await p;
      this.log("info", `${name}: acknowledged by ${a.label}.`);
    } catch (e) {
      this.log("error", `${name} failed: ${(e as Error).message}`);
      throw e;
    } finally {
      const { [name]: _done, ...rest } = this.state.pending;
      void _done;
      this.set({ pending: rest });
      await this.refresh();
    }
  }

  setScene(id: string) { return this.run("Change scene", "setScene", (a) => a.setScene(id)); }
  setPreviewScene(id: string) { return this.run("Change preview", "previewScene", (a) => a.setPreviewScene?.(id)); }
  transition() { return this.run("Transition", "transition", (a) => a.triggerTransition?.()); }
  startRecording() { return this.run("Start recording", "recording", (a) => a.startRecording()); }
  stopRecording() { return this.run("Stop recording", "recording", (a) => a.stopRecording()); }
  saveReplay() { return this.run("Save replay", "replayBuffer", (a) => a.saveReplay?.()); }
  createScene(name: string) {
    return this.run("Create scene", "createScene", (a) => a.createScene?.(name)).then(() => this.refreshScenes());
  }
  setInputMute(input: string, muted: boolean) { return this.run(`Mute ${input}`, "audioMute", (a) => a.setInputMute?.(input, muted)); }
  startStreaming() {
    if (this.state.rehearsal) return Promise.reject(new BroadcastError("unavailable", "Rehearsal mode is on — streaming is blocked."));
    return this.run("Start stream", "streaming", (a) => a.startStreaming());
  }
  stopStreaming() { return this.run("Stop stream", "streaming", (a) => a.stopStreaming()); }

  /** Test only: probe reachability + auth without keeping the connection. */
  async test(config: ConnectionConfig): Promise<{ ok: boolean; message: string; version?: ProviderVersion | null }> {
    const a = this.opts.adapterFactory ? this.opts.adapterFactory(this.state.provider) : createAdapter(this.state.provider, this.opts.socketFactory);
    const t0 = Date.now();
    try {
      await a.connect(config);
      const version = (await a.getVersion?.().catch(() => null)) ?? null;
      await a.disconnect();
      return { ok: true, message: `Connected and authenticated in ${Date.now() - t0} ms.`, version };
    } catch (e) {
      return { ok: false, message: scrub((e as Error).message, [config.secret, config.pairingCode]) };
    }
  }
}

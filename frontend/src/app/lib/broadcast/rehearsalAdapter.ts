// Local rehearsal provider — no broadcasting software involved. Scene switching
// and recording are SIMULATED and always labeled as rehearsal. Streaming is not
// available: rehearsal can never start a public stream.
import {
  NO_CAPABILITIES, UNKNOWN_STATUS,
  type BroadcastCapabilities, type BroadcastEventListener, type BroadcastProvider, type BroadcastScene, type BroadcastStatus, type ProviderVersion,
  BroadcastError,
} from "./types";
import { SCENE_ROLES } from "./sceneMap";

export class RehearsalAdapter implements BroadcastProvider {
  readonly id = "rehearsal" as const;
  readonly label = "Local rehearsal (simulated)";
  private connected = false;
  private program: string | null = null;
  private recording = false;
  private recordStart = 0;
  private listeners = new Set<BroadcastEventListener>();
  private scenes: BroadcastScene[] = SCENE_ROLES.map((r) => ({ id: r.defaultName, name: r.defaultName }));

  async connect() {
    this.connected = true;
    this.program = this.scenes[0].name;
  }
  async disconnect() {
    this.connected = false;
    this.recording = false;
    this.listeners.forEach((l) => l({ type: "closed", expected: true }));
  }
  subscribe(l: BroadcastEventListener) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }
  async getVersion(): Promise<ProviderVersion> {
    return { provider: "Rehearsal (simulated)", protocolVersion: "local" };
  }
  async getCapabilities(): Promise<BroadcastCapabilities> {
    return this.connected ? { ...NO_CAPABILITIES, scenes: true, setScene: true, recording: true, events: true } : { ...NO_CAPABILITIES };
  }
  async getStatus(): Promise<BroadcastStatus> {
    const secs = this.recording ? Math.floor((Date.now() - this.recordStart) / 1000) : 0;
    const tc = `${String(Math.floor(secs / 3600)).padStart(2, "0")}:${String(Math.floor(secs / 60) % 60).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
    return { ...UNKNOWN_STATUS, streaming: false, recording: this.recording, recordTimecode: this.recording ? tc : null, programScene: this.program };
  }
  async getScenes() {
    return this.scenes;
  }
  async setScene(id: string) {
    this.program = this.scenes.find((s) => s.id === id || s.name === id)?.name ?? id;
    this.listeners.forEach((l) => l({ type: "program-scene", scene: this.program! }));
  }
  async startRecording() {
    this.recording = true;
    this.recordStart = Date.now();
    this.listeners.forEach((l) => l({ type: "record", active: true, state: "rehearsal" }));
  }
  async stopRecording() {
    this.recording = false;
    this.listeners.forEach((l) => l({ type: "record", active: false, state: "rehearsal" }));
  }
  async startStreaming(): Promise<void> {
    throw new BroadcastError("unavailable", "Rehearsal cannot start a stream.");
  }
  async stopStreaming(): Promise<void> {
    throw new BroadcastError("unavailable", "Rehearsal has no stream.");
  }
}

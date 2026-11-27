// Unified broadcast provider contract. Adapters translate provider protocols
// (OBS WebSocket v5, Streamlabs Desktop JSON-RPC, the local companion bridge,
// local rehearsal) into this common shape. Capabilities gate every action.

export type ProviderId = "obs" | "streamlabs" | "bridge" | "rehearsal";

export interface ConnectionConfig {
  host: string;
  port: number;
  /** OBS password or Streamlabs token. Held in memory only; never persisted. */
  secret?: string;
  /** Bridge pairing code (bridge provider). */
  pairingCode?: string;
  timeoutMs?: number;
}

export interface BroadcastCapabilities {
  scenes: boolean;
  setScene: boolean;
  previewScene: boolean;
  studioMode: boolean;
  transition: boolean;
  streaming: boolean;
  recording: boolean;
  replayBuffer: boolean;
  stats: boolean;
  inputs: boolean;
  audioMute: boolean;
  createScene: boolean;
  events: boolean;
}

export const NO_CAPABILITIES: BroadcastCapabilities = {
  scenes: false, setScene: false, previewScene: false, studioMode: false, transition: false, streaming: false,
  recording: false, replayBuffer: false, stats: false, inputs: false, audioMute: false, createScene: false, events: false,
};

/** `null` = unknown (never assumed). */
export interface BroadcastStatus {
  streaming: boolean | null;
  streamReconnecting: boolean | null;
  streamTimecode: string | null;
  streamBytes: number | null;
  recording: boolean | null;
  recordTimecode: string | null;
  replayBuffer: boolean | null;
  programScene: string | null;
  previewScene: string | null;
  studioMode: boolean | null;
}

export const UNKNOWN_STATUS: BroadcastStatus = {
  streaming: null, streamReconnecting: null, streamTimecode: null, streamBytes: null, recording: null, recordTimecode: null,
  replayBuffer: null, programScene: null, previewScene: null, studioMode: null,
};

export interface BroadcastScene {
  id: string;
  name: string;
}

export interface BroadcastStats {
  cpuUsage: number | null;
  activeFps: number | null;
  averageFrameRenderTime: number | null;
  renderSkippedFrames: number | null;
  renderTotalFrames: number | null;
  outputSkippedFrames: number | null;
  outputTotalFrames: number | null;
}

export interface BroadcastInput {
  name: string;
  kind: string;
  muted: boolean | null;
  volumeDb: number | null;
}

export interface ProviderVersion {
  provider: string;
  providerVersion?: string;
  protocolVersion?: string;
  rpcVersion?: number;
  platform?: string;
}

export type BroadcastEvent =
  | { type: "program-scene"; scene: string }
  | { type: "preview-scene"; scene: string | null }
  | { type: "studio-mode"; enabled: boolean }
  | { type: "scenes-changed" }
  | { type: "stream"; active: boolean; state?: string }
  | { type: "record"; active: boolean; state?: string }
  | { type: "replay"; active: boolean; state?: string }
  | { type: "input-mute"; input: string; muted: boolean }
  | { type: "closed"; code?: number; reason?: string; expected: boolean };

export type BroadcastEventListener = (event: BroadcastEvent) => void;

export type BroadcastErrorCode = "unavailable" | "auth" | "timeout" | "not-connected" | "provider" | "unreachable" | "blocked";

export class BroadcastError extends Error {
  constructor(public code: BroadcastErrorCode, message: string) {
    super(message);
    this.name = "BroadcastError";
  }
}

export interface BroadcastProvider {
  readonly id: ProviderId;
  readonly label: string;
  connect(config: ConnectionConfig): Promise<void>;
  disconnect(): Promise<void>;
  getCapabilities(): Promise<BroadcastCapabilities>;
  getStatus(): Promise<BroadcastStatus>;
  getScenes(): Promise<BroadcastScene[]>;
  setScene(sceneId: string): Promise<void>;
  startRecording(): Promise<void>;
  stopRecording(): Promise<void>;
  startStreaming(): Promise<void>;
  stopStreaming(): Promise<void>;
  subscribe(listener: BroadcastEventListener): () => void;
  // Optional, capability-gated extensions.
  getVersion?(): Promise<ProviderVersion>;
  setPreviewScene?(sceneId: string): Promise<void>;
  triggerTransition?(): Promise<void>;
  getStats?(): Promise<BroadcastStats>;
  getInputs?(): Promise<BroadcastInput[]>;
  setInputMute?(input: string, muted: boolean): Promise<void>;
  saveReplay?(): Promise<void>;
  createScene?(name: string): Promise<void>;
}

/** Minimal WebSocket surface so adapters can be tested with a mock socket. */
export interface SocketLike {
  readyState: number;
  onopen: ((ev: any) => void) | null;
  onclose: ((ev: { code: number; reason: string }) => void) | null;
  onerror: ((ev: any) => void) | null;
  onmessage: ((ev: { data: any }) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}
export type SocketFactory = (url: string) => SocketLike;
export const browserSocketFactory: SocketFactory = (url) => new WebSocket(url) as unknown as SocketLike;
export const OPEN = 1;

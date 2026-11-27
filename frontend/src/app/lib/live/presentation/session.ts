import { toBroadcast } from "./payloads";
import type { LivePresentationState, OverlayPayload, RevealLayer, RundownItem } from "./types";

export const SESSION_KEY = "song-soliloquy.liveSession.v1";

export interface StudioSession {
  sessionId: string;
  revision: number;
  preview: OverlayPayload | null;
  program: OverlayPayload | null;
  /** Previous programs (most recent last), for Restore. */
  history: OverlayPayload[];
  frozen: boolean;
  songId: string | null;
  rundown: RundownItem[];
  cursor: number;
  /** Creator-confirmed readiness checks (non-secret). */
  checks: Record<string, boolean>;
  canvas: { w: number; h: number };
  updatedAt: string;
}

type KV = Pick<Storage, "getItem" | "setItem">;
const kvOr = (kv?: KV) => kv ?? (typeof localStorage !== "undefined" ? localStorage : null);
export const newSessionId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36);
const clone = <T,>(v: T): T => (v == null ? v : JSON.parse(JSON.stringify(v)));

function fresh(): StudioSession {
  return { sessionId: newSessionId(), revision: 0, preview: null, program: null, history: [], frozen: false, songId: null, rundown: [], cursor: -1, checks: {}, canvas: { w: 1920, h: 1080 }, updatedAt: new Date().toISOString() };
}

export class LiveSessionStore {
  state: StudioSession;
  private listeners = new Set<(s: StudioSession) => void>();
  private programListeners = new Set<(p: LivePresentationState) => void>();

  constructor(private kv?: KV) {
    let s: StudioSession | null = null;
    try {
      s = JSON.parse(kvOr(kv)?.getItem(SESSION_KEY) ?? "null");
    } catch {
      s = null;
    }
    this.state = s?.sessionId ? { ...fresh(), ...s } : fresh();
    // Persist a brand-new session at once so copied Browser Source URLs survive a reload.
    if (!s?.sessionId) {
      try {
        kvOr(kv)?.setItem(SESSION_KEY, JSON.stringify(this.state));
      } catch {
        /* storage unavailable */
      }
    }
  }

  onChange(l: (s: StudioSession) => void) {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  }
  /** Fires with the public (sanitized) state whenever Program changes. */
  onProgram(l: (p: LivePresentationState) => void) {
    this.programListeners.add(l);
    return () => void this.programListeners.delete(l);
  }

  publicState(): LivePresentationState {
    return { sessionId: this.state.sessionId, revision: this.state.revision, preview: null, program: toBroadcast(this.state.program), updatedAt: this.state.updatedAt };
  }

  private commit(patch: Partial<StudioSession>, programChanged = false) {
    const next = { ...this.state, ...patch, updatedAt: new Date().toISOString() };
    if (programChanged) next.revision = this.state.revision + 1;
    this.state = next;
    try {
      kvOr(this.kv)?.setItem(SESSION_KEY, JSON.stringify(next));
    } catch {
      /* storage full or unavailable */
    }
    this.listeners.forEach((l) => l(next));
    if (programChanged) {
      const pub = this.publicState();
      this.programListeners.forEach((l) => l(pub));
    }
  }

  /** Selecting material updates Preview only — always a copy, never shared with Program. */
  setPreview(p: OverlayPayload | null) {
    this.commit({ preview: clone(p) });
  }

  setReveal(target: "preview" | "program", layer: RevealLayer, on: boolean) {
    const cur = this.state[target];
    if (!cur) return;
    if (target === "program" && this.state.frozen) throw new Error("Program is frozen.");
    const next = { ...cur, reveal: { ...cur.reveal, [layer]: on } };
    this.commit({ [target]: next } as Partial<StudioSession>, target === "program");
  }

  /** Hide every analytical layer (source lyric stays) — or reset to the default sequence. */
  resetReveal(target: "preview" | "program", hideSourceToo = false) {
    const cur = this.state[target];
    if (!cur) return;
    if (target === "program" && this.state.frozen) throw new Error("Program is frozen.");
    const reveal = { source: !hideSourceToo, sound: false, meaning: false, connections: false, imagery: false, second: false, third: false, answer: false };
    this.commit({ [target]: { ...cur, reveal } } as Partial<StudioSession>, target === "program");
  }

  takeLive() {
    if (this.state.frozen) throw new Error("Program is frozen — unfreeze to take a new item live.");
    if (!this.state.preview) throw new Error("Nothing in Preview.");
    const history = this.state.program ? [...this.state.history, this.state.program].slice(-20) : this.state.history;
    this.commit({ program: clone(this.state.preview), history }, true);
  }

  clearProgram() {
    if (this.state.frozen) throw new Error("Program is frozen.");
    const history = this.state.program ? [...this.state.history, this.state.program].slice(-20) : this.state.history;
    this.commit({ program: null, history }, true);
  }

  /** Directly air a payload (break screen / end show), keeping Preview untouched. */
  airNow(p: OverlayPayload) {
    if (this.state.frozen) throw new Error("Program is frozen.");
    const history = this.state.program ? [...this.state.history, this.state.program].slice(-20) : this.state.history;
    this.commit({ program: clone(p), history }, true);
  }

  setFrozen(frozen: boolean) {
    this.commit({ frozen });
  }

  restoreLast() {
    if (this.state.frozen) throw new Error("Program is frozen.");
    const history = [...this.state.history];
    const last = history.pop();
    if (!last) throw new Error("No previous presentation.");
    this.commit({ program: last, history }, true);
  }

  // ── Rundown ──────────────────────────────────────────────────────────────
  setRundown(songId: string | null, items: RundownItem[]) {
    this.commit({ songId, rundown: items, cursor: -1 });
  }
  addItem(item: RundownItem) {
    this.commit({ rundown: [...this.state.rundown, item] });
  }
  removeItem(id: string) {
    const i = this.state.rundown.findIndex((x) => x.id === id);
    const rundown = this.state.rundown.filter((x) => x.id !== id);
    this.commit({ rundown, cursor: i >= 0 && this.state.cursor >= i ? Math.max(-1, this.state.cursor - 1) : this.state.cursor });
  }
  move(id: string, delta: -1 | 1) {
    const a = [...this.state.rundown];
    const i = a.findIndex((x) => x.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    const cursor = this.state.cursor === i ? j : this.state.cursor === j ? i : this.state.cursor;
    this.commit({ rundown: a, cursor });
  }
  toggleDone(id: string) {
    this.commit({ rundown: this.state.rundown.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) });
  }
  /** Jump: put an item into Preview (does not air it). */
  jump(index: number) {
    const item = this.state.rundown[index];
    if (!item) return;
    this.commit({ cursor: index, preview: clone(item.payload) });
  }
  next() {
    this.jump(Math.min(this.state.rundown.length - 1, this.state.cursor + 1));
  }
  previous() {
    this.jump(Math.max(0, this.state.cursor - 1));
  }
  /** Take the cursor item live and mark it completed. */
  takeItemLive(index: number) {
    this.jump(index);
    this.takeLive();
    this.commit({ rundown: this.state.rundown.map((x, i) => (i === index ? { ...x, done: true } : x)) });
  }

  setCheck(id: string, on: boolean) {
    this.commit({ checks: { ...this.state.checks, [id]: on } });
  }
  setCanvas(w: number, h: number) {
    this.commit({ canvas: { w, h } });
  }
  /** Rotate the session id (new Browser Source URL). Revision continues monotonically. */
  rotateSession() {
    this.commit({ sessionId: newSessionId() }, true);
  }
}

/** Monotonic merge used by every receiver: stale or foreign states never replace newer ones. */
export function acceptState(current: LivePresentationState | null, incoming: LivePresentationState | null | undefined, sessionId: string): LivePresentationState | null {
  if (!incoming || incoming.sessionId !== sessionId || typeof incoming.revision !== "number") return current;
  if (current && incoming.revision <= current.revision) return current;
  return incoming;
}

import type { LiveOverlayState } from "./liveTypes";
import { DEFAULT_OVERLAY_STATE } from "./liveTypes";

export const OVERLAY_STATE_KEY = "song-soliloquy.liveOverlayState.v1";

export function getLiveOverlayState(): LiveOverlayState {
  try {
    const raw = localStorage.getItem(OVERLAY_STATE_KEY);
    if (!raw) return { ...DEFAULT_OVERLAY_STATE };
    return { ...DEFAULT_OVERLAY_STATE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_OVERLAY_STATE };
  }
}

export function setLiveOverlayState(patch: Partial<LiveOverlayState>): LiveOverlayState {
  const current = getLiveOverlayState();
  const next: LiveOverlayState = { ...current, ...patch, updatedAt: new Date().toISOString() };
  try {
    localStorage.setItem(OVERLAY_STATE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function clearLiveOverlayState(): void {
  try {
    localStorage.removeItem(OVERLAY_STATE_KEY);
  } catch {}
}

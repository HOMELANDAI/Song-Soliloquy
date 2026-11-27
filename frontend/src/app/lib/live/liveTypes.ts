// ── Live overlay modes ────────────────────────────────────────────────────────

export type OverlayMode =
  | "title-card"
  | "bar-quote"
  | "bar-breakdown"
  | "key-bar"
  | "hottest-bar"
  | "context-nugget"
  | "notebooklm-question"
  | "youtube-angle"
  | "break-screen"
  | "ending-screen"
  // ── v3.1 Figurative Language overlays ────────────────────────────────────
  | "metaphor-card"
  | "entendre-card"
  | "wordplay-card"
  | "hidden";

export interface LiveOverlayState {
  /** ID (canonical slug) of the song currently in focus. */
  activeSongId: string | null;
  overlayMode: OverlayMode;
  /** Index into bar_analysis[], key_bars[], or notebooklm_pack.questions */
  activeItemIndex: number | null;
  /** Question category filter for NotebookLM question mode */
  questionCategory: "Meaning" | "Craft" | "Culture" | "Creator Use" | null;
  /** Optional custom text injected into the overlay */
  customText: string;
  /** Whether the stream is currently live */
  isLive: boolean;
  updatedAt: string;
}

export const DEFAULT_OVERLAY_STATE: LiveOverlayState = {
  activeSongId: null,
  overlayMode: "hidden",
  activeItemIndex: null,
  questionCategory: null,
  customText: "",
  isLive: false,
  updatedAt: new Date().toISOString(),
};

// ── Rundown ───────────────────────────────────────────────────────────────────

export type RundownItemType =
  | "title-card"
  | "bar-segment"
  | "hottest-bar"
  | "key-bar"
  | "youtube-angle"
  | "notebooklm-block"
  | "break"
  | "ending";

export interface LiveRundownItem {
  id: string;
  type: RundownItemType;
  label: string;
  songId?: string;
  itemIndex?: number;
  durationSeconds?: number;
  notes?: string;
}

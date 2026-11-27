import type { SceneRole } from "../../broadcast/sceneMap";

export type RevealLayer = "source" | "sound" | "meaning" | "connections" | "imagery" | "second" | "third" | "answer";

export type OverlayKind =
  | "starting-soon" | "title" | "context" | "context-card" | "key-bar" | "bar" | "hottest-bar" | "figurative" | "entendre"
  | "question" | "connections" | "piction" | "hall" | "discussion" | "food-for-thought" | "break" | "ending" | "lower-third" | "custom";

export interface PayloadAnnotation {
  line: number;
  start: number;
  end: number;
  layer: "sound" | "meaning" | "entendre" | "reference";
  color: string;
  label?: string;
}

/** Self-contained presentation card — the Browser Source never needs the creator's library. */
export interface OverlayPayload {
  id: string;
  kind: OverlayKind;
  label: string;
  role?: SceneRole;
  eyebrow?: string;
  title?: string;
  credit?: { artist: string; song: string };
  /** Exact source lyric lines, verbatim. */
  lines?: string[];
  /** Commentary, kept separate from lyric wording. */
  body?: string[];
  score?: number | null;
  scoreLabel?: string;
  format?: string;
  annotations?: PayloadAnnotation[];
  connectors?: { from: number; to: number; label: string }[];
  meanings?: { layer: number; text: string }[];
  images?: { src: string; alt: string }[];
  /** Guess the Bar: index of the hidden answer line in `lines`. */
  guessAnswerLine?: number;
  reveal: Record<RevealLayer, boolean>;
  /** Layers this payload actually has data for. */
  available: RevealLayer[];
}

/** Studio-side state. Only `program` (sanitized) is ever published to Browser Sources. */
export interface LivePresentationState {
  sessionId: string;
  revision: number;
  preview: OverlayPayload | null;
  program: OverlayPayload | null;
  updatedAt: string;
}

export interface RundownItem {
  id: string;
  label: string;
  payload: OverlayPayload;
  done: boolean;
  manual?: boolean;
}

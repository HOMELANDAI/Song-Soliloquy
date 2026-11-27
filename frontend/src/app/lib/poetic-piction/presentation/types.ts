// Poetic Piction presentation records — the audience-facing playback layer for
// saved artwork. Kept separate from the canonical song-analysis JSON and from
// authoring studies (song-soliloquy.poeticPictionStudies.v1).

export interface PresentationLine {
  /** Stable occurrence id — identical lyric lines keep distinct ids. */
  id: string;
  text: string;
  /** Library-source playback: the canonical section this occurrence belongs to. */
  section?: string;
  /** Section occurrence index in source order (repeated "Hook"s stay distinct). */
  sectionIndex?: number;
}

export interface PresentationPair {
  /** Approved relationship type, e.g. MOTIF, CONTRAST, CONTINUATION, CALLBACK. */
  name: string;
  /** Index of the earlier cue this one relates to. */
  otherCue: number;
  expl: string;
}

export interface PresentationCue {
  id: string;
  lineId: string;
  lineIndex: number;
  /** Exact source phrase; lines[lineIndex].text.slice(start, end) === phrase. */
  phrase: string;
  start: number;
  end: number;
  /** Art zone key. Empty for source-only playback — no image location is implied. */
  zone: string;
  label: string;
  note: string;
  pair?: PresentationPair;
}

export interface ArtZone {
  /** Percent of the artwork's intrinsic content box. */
  x: number;
  y: number;
  label: string;
  /** Scene variant (e.g. precinct, mother, street, soul) for art effects. */
  scene: string;
}

export interface PresentationArt {
  src: string;
  width: number;
  height: number;
  alt: string;
}

export interface PresentationMetadata {
  artist: string;
  song: string;
  producer?: string;
  project?: string;
  releaseDate?: string;
}

interface EntryBase {
  /** Stable artwork id — the gallery's only durable selection key. */
  id: string;
  /** Collection number shown as "PP / 001". */
  number: string;
  format: string;
  metadata: PresentationMetadata;
  art: PresentationArt;
}

/**
 * Playable in the theater. `mapped`: verified phrase↔art-zone map (Midsommar).
 * `source-only`: approved Library lyrics with literal sequential cues and a
 * neutral full-artwork response — no invented image connections.
 */
export interface PresentationRecord extends EntryBase {
  status: "published";
  mode: "mapped" | "source-only";
  lines: PresentationLine[];
  cues: PresentationCue[];
  zones: Record<string, ArtZone>;
  /** Illustrative pacing until verified audio/timecodes exist. */
  timing: { mode: "illustrative"; cueMs: number };
  source: { kind: "reference-fixture" | "song-record"; songId?: string; revision?: string; linkMethod?: LinkMethod; note: string };
}

export type LinkMethod = "explicit" | "unique-metadata" | "admin-confirmed";

export type Readiness = "ready-mapped" | "ready-source" | "approval-needed" | "link-needed" | "ambiguous" | "source-missing";

/** Real artwork that cannot play yet: shown with an actionable status, never fake-synchronized. */
export interface PreviewRecord extends EntryBase {
  status: "preview";
  readiness: Exclude<Readiness, "ready-mapped" | "ready-source">;
  songId?: string;
  reason: string;
}

export type GalleryEntry = PresentationRecord | PreviewRecord;

/** Gallery artwork registry record. Lyrics are never stored here — they come from the linked Library song. */
export interface ArtworkRecord {
  id: string;
  number: string;
  format: string;
  /** Song identity as printed on / supplied with the artwork. */
  metadata: PresentationMetadata;
  art: PresentationArt;
  /** Explicit canonical song link (wins over everything else). */
  linkedSongId?: string;
  /** Verified alternate identities (e.g. full collaboration credit printed on the art). */
  identityAliases?: Array<{ artist: string; song: string; note: string }>;
}

// Analyze Lyrics (Deep Dive V2.0 Mode B) — client-side types. The response
// profile types come from the Edge Function's contract module (type-only, so
// none of the server code is bundled into the app).
export type {
  Anchor,
  BarUnit,
  Confidence,
  CulturalReference,
  Device,
  DiagnosticsIssue,
  DiagnosticsScope,
  DiagnosticsSourceMetadata,
  DiagnosticsValidation,
  HottestBar,
  KeyBar,
  LockedLine,
  LockedSection,
  LockedSource,
  LyricDiagnostics,
  Quotable,
  RhymeLine,
  RhymeMap,
  RhymeSpan,
  ScoreComponents,
  SpanVerification,
} from "../../../../supabase/functions/song-soliloquy-analyze/diagnosticsContract.ts";

import type {
  DiagnosticsScope,
  DiagnosticsValidation,
  LockedSource,
  LyricDiagnostics,
  ScoreComponents,
} from "../../../../supabase/functions/song-soliloquy-analyze/diagnosticsContract.ts";

/** Form values as typed; the server normalizes blanks to null. */
export interface DiagnosticsMetadataInput {
  artist: string;
  evaluated_performer?: string;
  song: string;
  project: string;
  featured_artists: string;
  producer: string;
  release_date: string;
  version: string;
}

export interface DiagnosticsInput {
  lyrics: string;
  metadata: DiagnosticsMetadataInput;
  scope: DiagnosticsScope;
}

/** One completed, server-validated run: source, model output and validation kept separate. */
export interface DiagnosticsRun {
  source: LockedSource;
  diagnostics: LyricDiagnostics;
  validation: DiagnosticsValidation;
  engine_version: string;
  diagnostics_engine_version: string;
  schema_version: string;
  model: string | null;
  completed_at: string;
  evaluated_performer?: string | null;
}

export const SCOPE_OPTIONS: { value: DiagnosticsScope; label: string }[] = [
  { value: "full_song", label: "Full song" },
  { value: "verse", label: "Verse" },
  { value: "passage", label: "Passage" },
  { value: "single_line", label: "Single line" },
];

/** V2.0 §4.6 rubric, in display order. */
export const RUBRIC: { key: keyof ScoreComponents; label: string; max: number }[] = [
  { key: "wordplay", label: "Wordplay & layered meaning", max: 20 },
  { key: "originality", label: "Originality & economy", max: 20 },
  { key: "technical_construction", label: "Technical construction", max: 15 },
  { key: "emotional_philosophical_force", label: "Emotional / philosophical force", max: 15 },
  { key: "quotability", label: "Quotability", max: 10 },
  { key: "delivery_potential", label: "Delivery potential", max: 10 },
  { key: "representation", label: "Representation of the work", max: 10 },
];

export const EMPTY_METADATA: DiagnosticsMetadataInput = {
  artist: "",
  song: "",
  project: "",
  featured_artists: "",
  producer: "",
  release_date: "",
  version: "",
};

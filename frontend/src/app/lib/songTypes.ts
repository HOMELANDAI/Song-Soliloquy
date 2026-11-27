import type { SongAnalysis, PublicationStatus } from "../data/types";

/**
 * A fully stored song record — extends SongAnalysis with ALL routing and
 * provenance fields required for reliable cross-component resolution.
 */
export interface StoredSong extends SongAnalysis {
  // ── Routing ────────────────────────────────────────────────────────────
  /** Canonical public URL segment derived from metadata (artist + song title). */
  canonicalSlug: string;
  /** Same as canonicalSlug (explicit alias for clarity). */
  slug: string;
  /** Every other slug that resolves to this song (aliases, filename slugs …). */
  slugAliases: string[];
  /**
   * ALL locators that identify this song — pre-computed at save time.
   * resolveSongAnalysis checks this array so it never misses an alias.
   */
  locators: string[];

  // ── Provenance ─────────────────────────────────────────────────────────
  /** Quick-access copy of metadata.song */
  title: string;
  /** Quick-access copy of metadata.artist */
  artist: string;
  /** Original filename as uploaded, e.g. "skyzoo-dumbo-station-breakdown.md" */
  sourceFilename?: string;
  /** Filename base slugified without any cleaning. */
  sourceFilenameSlug?: string;
  /** Filename base after stripping the .md/.txt extension — raw import identifier. */
  importSlug?: string;
  /**
   * Stable unique identifier — generated once at import time (crypto.randomUUID).
   * The `id` (canonicalSlug) is display/routing; uniqueId is used for storage
   * deduplication and tombstoning after permanent delete.
   */
  uniqueId?: string;
  /** schema_version from the structured payload, if any. */
  schemaVersion?: string | null;
  /** "complete" | "partial" | "incomplete" — set by export engine or Lyrics Completion dialog. */
  export_status?: "complete" | "partial" | "incomplete";
  /** Schema fields still needed for a complete export, e.g. ["lyrics", "bar_analysis"] */
  missing_required_fields?: string[];
  /** Identity that completed the lyrics and timestamp */
  lyrics_completed_by?: string;
  lyrics_completed_at?: string;
  /** Original raw markdown/text content — kept so records can be re-parsed/repaired. */
  rawMarkdown?: string;

  // ── Content integrity (v3.2) ───────────────────────────────────────────────
  rawMarkdownHash?: string;
  lyricsHash?: string;
  barAnalysisHash?: string;
  contentHash?: string;
  parserWarnings?: string[];
  parseStatus?: "complete" | "partial" | "failed";
  /** True only for records that come from DEMO_ANALYSES. Never true for uploads. */
  isDemo?: boolean;

  createdAt: string;
  updatedAt: string;
  publication_status: PublicationStatus;

  // ── Library governance (v3.3) ─────────────────────────────────────────────
  /** "draft" | "published" | "archived" | "deleted" */
  status?: "draft" | "published" | "archived" | "deleted";
  visibility?: "private" | "unlisted" | "public";
  isPinned?: boolean;
  sortOrder?: number | null;
  archivedAt?: string | null;
  deletedAt?: string | null;
  replacedById?: string | null;
  previousVersionIds?: string[];
  adminNotes?: string | null;
}

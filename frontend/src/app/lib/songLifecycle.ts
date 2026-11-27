export type SongStatus = "draft" | "published" | "archived" | "deleted";
export type SongVisibility = "private" | "unlisted" | "public";

export interface SongLifecycle {
  status: SongStatus;
  visibility: SongVisibility;
  isPinned: boolean;
  sortOrder: number | null;
  archivedAt: string | null;
  deletedAt: string | null;
  replacedById: string | null;
  previousVersionIds: string[];
  adminNotes: string | null;
}

export const DEFAULT_LIFECYCLE: SongLifecycle = {
  status: "published",
  visibility: "public",
  isPinned: false,
  sortOrder: null,
  archivedAt: null,
  deletedAt: null,
  replacedById: null,
  previousVersionIds: [],
  adminNotes: null,
};

/** True if the song should appear in the public Library. */
export function isPubliclyVisible(
  lifecycle: Partial<SongLifecycle> & { publication_status?: string }
): boolean {
  const status = lifecycle.status ?? lifecycle.publication_status;
  const visibility = lifecycle.visibility ?? "public";
  return status === "published" && visibility === "public" && !lifecycle.deletedAt;
}

/**
 * Membership in the public Library page: published + public + not deleted.
 * Demo songs (isDemo=true) bypass the lifecycle check so they always show.
 */
export function isInPublicLibrary(
  song: Partial<SongLifecycle> & { publication_status?: string; isDemo?: boolean }
): boolean {
  return !!song.isDemo || isPubliclyVisible(song);
}

export const STATUS_LABEL: Record<SongStatus, string> = {
  draft:     "Draft",
  published: "Published",
  archived:  "Archived",
  deleted:   "Deleted",
};

export const STATUS_STYLE: Record<SongStatus, string> = {
  draft:     "border-gold/40 text-gold bg-gold/10",
  published: "border-emerald-500/50 text-emerald-400 bg-emerald-500/10",
  archived:  "border-smoke/40 text-smoke bg-smoke/10",
  deleted:   "border-blood/40 text-[#e08585] bg-blood/10",
};

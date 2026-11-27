/**
 * Admin mutations for the Song Soliloquy Library governance system.
 * All mutations update localStorage and emit activity log entries.
 * Supabase sync is a no-op for the Figma preview.
 */
import type { StoredSong } from "./songTypes";
import type { SongVisibility } from "./songLifecycle";
import {
  getUploadedSongAnalyses,
  saveUploadedSongAnalysis,
  UPLOADED_SONGS_KEY,
} from "./uploadedSongStore";
import { appendActivity } from "./adminActivityLog";

// ── Internal helpers ──────────────────────────────────────────────────────────

function mutateSong(
  id: string,
  updater: (s: StoredSong) => StoredSong
): StoredSong | null {
  const all = getUploadedSongAnalyses();
  const idx = all.findIndex((s) => s.id === id);
  if (idx < 0) return null;
  const updated = updater({ ...all[idx] });
  all[idx] = updated;
  try { localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(all)); } catch {}
  return updated;
}

function readAll(): StoredSong[] { return getUploadedSongAnalyses(); }

// ── Public API ────────────────────────────────────────────────────────────────

export function archiveSong(id: string): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    status: "archived" as const,
    archivedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  if (!song) return false;
  appendActivity({ action: "song_archived", songId: id, songTitle: song.title });
  return true;
}

export function restoreSong(id: string): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    status: "published" as const,
    archivedAt: null,
    deletedAt: null,
    updatedAt: new Date().toISOString(),
  }));
  if (!song) return false;
  appendActivity({ action: "song_restored", songId: id, songTitle: song.title });
  return true;
}

export function softDeleteSong(id: string): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    status: "deleted" as const,
    deletedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
  if (!song) return false;
  appendActivity({ action: "song_soft_deleted", songId: id, songTitle: song.title });
  return true;
}

export function permanentDeleteSong(id: string): boolean {
  const all = getUploadedSongAnalyses();
  const song = all.find((s) => s.id === id);
  if (!song) return false;
  // Guard: never permanently delete demo songs
  if (song.isDemo) return false;
  const filtered = all.filter((s) => s.id !== id);
  try { localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(filtered)); } catch { return false; }
  appendActivity({
    action: "song_permanently_deleted",
    songId: id,
    songTitle: song.title,
    details: "Record removed from localStorage.",
  });
  return true;
}

export function pinSong(id: string): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    isPinned: true,
    updatedAt: new Date().toISOString(),
  }));
  if (!song) return false;
  appendActivity({ action: "song_pinned", songId: id, songTitle: song.title });
  return true;
}

export function unpinSong(id: string): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    isPinned: false,
    updatedAt: new Date().toISOString(),
  }));
  if (!song) return false;
  appendActivity({ action: "song_unpinned", songId: id, songTitle: song.title });
  return true;
}

export function setVisibility(id: string, visibility: SongVisibility): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    visibility,
    updatedAt: new Date().toISOString(),
  }));
  if (!song) return false;
  appendActivity({
    action: "song_updated",
    songId: id,
    songTitle: song.title,
    details: `visibility → ${visibility}`,
  });
  return true;
}

export function setAdminNotes(id: string, notes: string): boolean {
  const song = mutateSong(id, (s) => ({
    ...s,
    adminNotes: notes,
    updatedAt: new Date().toISOString(),
  }));
  return !!song;
}

/**
 * Replace an existing song's content while keeping its canonicalSlug.
 * Adds the old ID to previousVersionIds and logs the replacement.
 */
export function replaceSong(existingId: string, newSong: StoredSong): StoredSong | null {
  const all = getUploadedSongAnalyses();
  const existing = all.find((s) => s.id === existingId);
  if (!existing) return null;

  const replaced: StoredSong = {
    ...newSong,
    id: existing.canonicalSlug || existing.id,   // keep public URL
    canonicalSlug: existing.canonicalSlug || existing.id,
    slug: existing.canonicalSlug || existing.id,
    locators: existing.locators,
    slugAliases: existing.slugAliases,
    slug_aliases: existing.slug_aliases,
    previousVersionIds: [
      ...(existing.previousVersionIds ?? []),
      existing.id,
    ],
    replacedById: null,
    status: existing.status ?? "published",
    visibility: existing.visibility ?? "public",
    isPinned: existing.isPinned ?? false,
    sortOrder: existing.sortOrder ?? null,
    adminNotes: existing.adminNotes ?? null,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  mutateSong(existing.id, () => replaced);
  appendActivity({
    action: "song_replaced",
    songId: replaced.id,
    songTitle: replaced.title,
    details: `Replaced with ${newSong.sourceFilename ?? "new upload"}`,
  });
  return replaced;
}

/**
 * Reorder: swap a song with its neighbour.
 */
export function moveSong(id: string, direction: "up" | "down"): boolean {
  const all = getUploadedSongAnalyses();
  const idx = all.findIndex((s) => s.id === id);
  if (idx < 0) return false;
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= all.length) return false;
  [all[idx], all[swapIdx]] = [all[swapIdx], all[idx]];
  // Assign sortOrder based on position
  all.forEach((s, i) => { s.sortOrder = i; s.updatedAt = new Date().toISOString(); });
  try { localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(all)); } catch {}
  appendActivity({ action: "song_reordered", songId: id, songTitle: all[swapIdx].title });
  return true;
}

/** Return all songs (uploaded + demo stubs) for admin view. */
export function getAllSongsForAdmin(): StoredSong[] {
  return readAll();
}

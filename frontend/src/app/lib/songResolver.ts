import { getStaticSongs } from "./staticSongStore";
import { getUploadedSongAnalyses } from "./uploadedSongStore";
import type { StoredSong } from "./songTypes";
import { normalizeSlug, fuzzyMatchSong } from "./songSlug";

/**
 * Merge static (demo) songs and localStorage uploads.
 * Uploaded songs override static songs with the same id.
 */
export function getAllSongAnalyses(): StoredSong[] {
  const byId = new Map<string, StoredSong>();
  for (const s of getStaticSongs()) byId.set(s.id, s);
  for (const s of getUploadedSongAnalyses()) byId.set(s.id, s);
  return [...byId.values()];
}

// Every raw locator string for a song (id, slug, canonicalSlug, importSlug,
// sourceFilenameSlug, slugAliases, slug_aliases, locators).
function rawLocators(song: StoredSong): string[] {
  return [
    song.id,
    song.slug,
    song.canonicalSlug,
    song.importSlug,
    song.sourceFilenameSlug,
    ...(song.slugAliases ?? []),
    ...(song.slug_aliases ?? []),
    ...(song.locators ?? []),
  ].filter((s): s is string => typeof s === "string" && s.length > 0);
}

// Normalized (slugified) set for robust comparison.
function normalizedLocators(song: StoredSong): Set<string> {
  return new Set(rawLocators(song).map((l) => normalizeSlug(l)));
}

/**
 * Resolve ANY locator to a StoredSong.
 *
 * Pass 1 — normalized match against every locator field
 *          (id, slug, canonicalSlug, sourceFilenameSlug, importSlug,
 *           slugAliases, locators — all slugified on both sides).
 * Pass 2 — fuzzy: all artist AND title tokens appear in the locator.
 */
export function resolveSongAnalysis(locator: string): StoredSong | undefined {
  if (!locator) return undefined;
  const all = getAllSongAnalyses();
  const target = normalizeSlug(locator);

  // Pass 1 — normalized locator match (covers exact too)
  for (const song of all) {
    if (normalizedLocators(song).has(target)) return song;
  }

  // Pass 2 — fuzzy token matching (uploaded songs first)
  const uploaded = getUploadedSongAnalyses();
  for (const song of [...uploaded, ...getStaticSongs()]) {
    if (fuzzyMatchSong(locator, song.artist, song.title)) return song;
  }

  return undefined;
}

// ── Debug info ────────────────────────────────────────────────────────────────

export function getResolverDebugInfo(requestedLocator: string) {
  const all = getAllSongAnalyses();
  const uploaded = getUploadedSongAnalyses();
  return {
    requestedLocator,
    normalizedTarget: normalizeSlug(requestedLocator),
    uploadedCount: uploaded.length,
    totalCount: all.length,
    knownSongs: all.map((s) => ({
      id: s.id,
      title: s.title || s.metadata?.song || "",
      artist: s.artist || s.metadata?.artist || "",
      slug: s.slug,
      canonicalSlug: s.canonicalSlug,
      importSlug: s.importSlug,
      sourceFilenameSlug: s.sourceFilenameSlug,
      locators: rawLocators(s),
    })),
  };
}

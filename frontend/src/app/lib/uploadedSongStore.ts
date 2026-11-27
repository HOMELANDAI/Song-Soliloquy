import type { StoredSong } from "./songTypes";
import {
  getCanonicalSongSlug,
  cleanFilenameSlug,
  normalizeSlug,
  buildSlugAliases,
} from "./songSlug";
import { extractSongMetadata, stripMarkdown } from "./songMetadataExtractor";

export const UPLOADED_SONGS_KEY = "song-soliloquy.uploadedSongs.v1";
export const LEGACY_KEY = "ss_uploaded_analyses";

// ── Shared normalizer ─────────────────────────────────────────────────────────
// Used by BOTH parse-time save AND read-time repair so every stored record has
// clean metadata, a metadata-first canonical slug, and a complete locators list.

export function finalizeStoredSong(song: StoredSong, sourceFilename?: string): StoredSong {
  const filename = sourceFilename || song.sourceFilename || song.id || "";
  const filenameBase = filename.replace(/\.[^.]+$/, "");

  // Re-extract from raw markdown if we have it (repairs polluted records);
  // otherwise clean up whatever title/artist is already stored.
  let title  = "";
  let artist = "";
  let suggestedSlug = song.metadata?.suggested_url_slug || "";

  if (song.rawMarkdown) {
    const ex = extractSongMetadata(song.rawMarkdown);
    title  = ex.title;
    artist = ex.artist;
    suggestedSlug = suggestedSlug || ex.suggestedSlug;
  }

  // Fallbacks — strip markdown from any pre-existing values
  title  = title  || stripMarkdown(song.title || song.metadata?.song || "");
  artist = artist || stripMarkdown(song.artist || song.metadata?.artist || "");

  // ── Canonical slug priority ────────────────────────────────────────────
  //  1. metadata.slug / suggested_url_slug   2. artist + title   3. filename cleanup
  const canonicalSlug = getCanonicalSongSlug({
    artist: artist || undefined,
    title: title || undefined,
    suggestedSlug: suggestedSlug || undefined,
    filename: filenameBase,
  });

  const sourceFilenameSlug = normalizeSlug(filenameBase);
  const importSlug         = normalizeSlug(filenameBase);
  const cleanedFilename    = cleanFilenameSlug(filenameBase);

  const slugAliases = buildSlugAliases(canonicalSlug, [
    song.id,                     // preserve any prior id as alias (old URLs redirect)
    song.slug,
    song.canonicalSlug,
    sourceFilenameSlug,
    importSlug,
    cleanedFilename,
    suggestedSlug,
    normalizeSlug(`${artist}-${title}`),
    artist ? normalizeSlug(artist) : "",
    title ? normalizeSlug(title) : "",
    ...(song.slugAliases ?? []),
    ...(song.slug_aliases ?? []),
  ]);

  const locators = [...new Set([
    canonicalSlug,
    song.id,
    song.slug,
    song.canonicalSlug,
    importSlug,
    sourceFilenameSlug,
    cleanedFilename,
    ...slugAliases,
    ...(song.locators ?? []),
  ].filter((s): s is string => typeof s === "string" && s.length > 0))];

  // ── Unique ID: generate once, preserve on update ─────────────────────────
  const uniqueId = song.uniqueId
    ?? (typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

  // ── Slug collision detection: append -2, -3 if same slug exists already ──
  let resolvedSlug = canonicalSlug;
  const existing = rawRead(UPLOADED_SONGS_KEY);
  const collision = existing.find(
    (s) => s.id === canonicalSlug && s.uniqueId && s.uniqueId !== uniqueId
  );
  if (collision) {
    let n = 2;
    while (existing.some((s) => s.id === `${canonicalSlug}-${n}` && s.uniqueId !== uniqueId)) n++;
    resolvedSlug = `${canonicalSlug}-${n}`;
  }

  return {
    ...song,
    id: resolvedSlug,
    slug: resolvedSlug,
    canonicalSlug: resolvedSlug,
    slugAliases,
    slug_aliases: slugAliases,
    locators,
    uniqueId,
    title: title || song.title,
    artist: artist || song.artist,
    sourceFilename: filename || song.sourceFilename,
    sourceFilenameSlug,
    importSlug,
    updatedAt: new Date().toISOString(),
    metadata: {
      ...song.metadata,
      ...(title  && { song: title }),
      ...(artist && { artist }),
      ...(suggestedSlug && { suggested_url_slug: suggestedSlug }),
    },
    // Seed lifecycle defaults for records that don't have them yet
    status: song.status ?? "published",
    visibility: song.visibility ?? "public",
    isPinned: song.isPinned ?? false,
    sortOrder: song.sortOrder ?? null,
    archivedAt: song.archivedAt ?? null,
    deletedAt: song.deletedAt ?? null,
    replacedById: song.replacedById ?? null,
    previousVersionIds: song.previousVersionIds ?? [],
    adminNotes: song.adminNotes ?? null,
    isDemo: song.isDemo ?? false,
  };
}

// ── Read (with repair migration) ──────────────────────────────────────────────

function rawRead(key: string): StoredSong[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** True if a record looks polluted (markdown in title, junk slug, or demo leak). */
function isMalformed(s: StoredSong): boolean {
  const badTitle = /[*#`\[\]]/.test(s.title || "");
  const badSlug = /song-soliloquy|breakdown|analysis/.test(s.canonicalSlug || "");
  const missingLocators = !Array.isArray(s.locators) || s.locators.length === 0;
  return badTitle || badSlug || missingLocators;
}

/**
 * True if this record's lyrics appear to be demo content rather than extracted
 * content. A record that has lyrics but is NOT a demo record AND the lyrics
 * look like the default demo ("I kept the receipts") is leaked demo content.
 */
function hasDemoContentLeak(s: StoredSong): boolean {
  if (s.isDemo) return false;
  // Check if the first lyric line matches the demo song's first line
  const DEMO_FIRST_LINE = "I kept the receipts of every promise that they burned,";
  const firstLine = s.lyrics?.[0]?.lines?.[0]?.text ?? "";
  return firstLine === DEMO_FIRST_LINE;
}

export function getUploadedSongAnalyses(): StoredSong[] {
  // Migrate legacy key → current key (once)
  const legacy = rawRead(LEGACY_KEY);
  if (legacy.length > 0) {
    try {
      const current = rawRead(UPLOADED_SONGS_KEY);
      const ids = new Set(current.map((s) => s.id));
      const merged = [...legacy.filter((s) => !ids.has(s.id)), ...current];
      localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(merged));
      localStorage.removeItem(LEGACY_KEY);
    } catch {}
  }

  const records = rawRead(UPLOADED_SONGS_KEY);
  if (records.length === 0) return [];

  // Repair malformed records in place
  let changed = false;
  const repaired = records.map((r) => {
    if (isMalformed(r)) {
      changed = true;
      return finalizeStoredSong(r, r.sourceFilename);
    }
    // Clear demo-content leak: wipe leaked lyrics/bars, mark as needing re-parse
    if (hasDemoContentLeak(r)) {
      changed = true;
      return {
        ...finalizeStoredSong(r, r.sourceFilename),
        lyrics: [],
        bar_analysis: [],
        key_bars: [],
        hottest_bar: {
          bar: "", score: 0, why_it_wins: "", surface_meaning: "",
          hidden_meaning: "", technical_craft: "",
          viewer_reaction_potential: "", youtube_discussion_value: "",
        },
        parseStatus: "partial" as const,
        parserWarnings: [
          ...(r.parserWarnings ?? []),
          "Demo content leak detected and cleared. Re-upload this file to restore extracted content.",
        ],
        isDemo: false,
      };
    }
    return r;
  });

  if (changed) {
    try {
      localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(repaired));
    } catch {}
  }
  return repaired;
}

// ── Write ─────────────────────────────────────────────────────────────────────

export function saveUploadedSongAnalysis(song: StoredSong): StoredSong {
  const finalized = finalizeStoredSong(song, song.sourceFilename);
  try {
    const existing = getUploadedSongAnalyses();
    const updated = [finalized, ...existing.filter((s) => s.id !== finalized.id)];
    localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn("[uploadedSongStore] write failed:", e);
  }
  return finalized;
}

export function removeUploadedSongAnalysis(id: string): void {
  try {
    const updated = getUploadedSongAnalyses().filter((s) => s.id !== id);
    localStorage.setItem(UPLOADED_SONGS_KEY, JSON.stringify(updated));
  } catch {}
}

/** Debug/admin: wipe all uploaded-song localStorage keys. */
export function clearUploadedSongCache(): void {
  try {
    localStorage.removeItem(UPLOADED_SONGS_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {}
}

import { indexedLyricLines } from "../anchors";
import { isInPublicLibrary } from "../../songLifecycle";
import type { ArtworkRecord, LinkMethod, Readiness } from "./types";

/** Durable artwork → canonical song associations (separate from songs and studies). */
export const ARTWORK_LINKS_KEY = "song-soliloquy.poeticPictionArtworkLinks.v1";
const LINKS_EVENT = "ss:poetic-piction-artwork-links";

export interface ArtworkLink {
  artworkId: string;
  songId: string;
  method: Exclude<LinkMethod, "explicit">;
  linkedAt: string;
  sourceRevision?: string;
}

/** Minimal Library song shape the resolver reads (StoredSong-compatible). */
export interface LibrarySong {
  id?: string;
  canonicalSlug?: string;
  uniqueId?: string;
  title?: string;
  artist?: string;
  metadata?: { song?: string; artist?: string; project?: string };
  status?: string;
  visibility?: string;
  publication_status?: string;
  deletedAt?: string | null;
  isDemo?: boolean;
  lyrics?: unknown;
  lyricsHash?: string;
  contentHash?: string;
  updatedAt?: string;
}

export interface SongCandidate {
  songId: string;
  artist: string;
  song: string;
  project?: string;
  approved: boolean;
  lineCount: number;
}

export interface ArtworkResolution {
  artworkId: string;
  readiness: Readiness;
  songId?: string;
  song?: LibrarySong;
  method?: LinkMethod;
  candidates: SongCandidate[];
  reason: string;
}

/**
 * Conservative identity normalization: Unicode NFKC, case, typographic quotes,
 * "&"/"and", incidental punctuation and spacing. Words are never dropped, so
 * qualifiers such as "(Freestyle)", "Remix" or "Live" keep songs distinct.
 */
export function normalizeIdentity(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B\u2032`]/g, "'")
    .replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/&/g, " and ")
    .replace(/['".,!?:;]/g, "")
    .replace(/[()[\]{}\-_/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const songIdOf = (s: LibrarySong) => s.id || s.canonicalSlug || s.uniqueId || "";
const titleOf = (s: LibrarySong) => s.metadata?.song || s.title || "";
const artistOf = (s: LibrarySong) => s.metadata?.artist || s.artist || "";
const isDeleted = (s: LibrarySong) => !!s.deletedAt || s.status === "deleted";
/** Same approval interpretation as the Library page and Song Detail. */
export const isApprovedSong = (s: LibrarySong) => !isDeleted(s) && isInPublicLibrary(s as Parameters<typeof isInPublicLibrary>[0]);
export const lyricLineCount = (s: LibrarySong) => indexedLyricLines(s).filter((l) => l.line.trim()).length;
export const sourceRevisionOf = (s: LibrarySong) => s.lyricsHash || s.contentHash || s.updatedAt || "";

export function toCandidate(s: LibrarySong): SongCandidate {
  return { songId: songIdOf(s), artist: artistOf(s), song: titleOf(s), project: s.metadata?.project, approved: isApprovedSong(s), lineCount: lyricLineCount(s) };
}

function findSong(songs: LibrarySong[], id: string) {
  return songs.find((s) => !isDeleted(s) && (s.id === id || s.canonicalSlug === id || s.uniqueId === id));
}

/** Songs whose title AND artist both match one of the artwork's verified identities. */
export function exactIdentityMatches(art: ArtworkRecord, songs: LibrarySong[]): LibrarySong[] {
  const identities = [{ artist: art.metadata.artist, song: art.metadata.song }, ...(art.identityAliases ?? [])].map((i) => ({
    artist: normalizeIdentity(i.artist),
    song: normalizeIdentity(i.song),
  }));
  const seen = new Set<string>();
  return songs.filter((s) => {
    if (isDeleted(s)) return false;
    const id = songIdOf(s);
    const title = normalizeIdentity(titleOf(s));
    const artist = normalizeIdentity(artistOf(s));
    const hit = !!id && !seen.has(id) && identities.some((i) => i.song === title && i.artist === artist);
    if (hit) seen.add(id);
    return hit;
  });
}

/**
 * Resolve one artwork independently: explicit link → saved association →
 * unique exact title+artist match. Never by title alone, filename, OCR,
 * similarity, or list position. Readiness then follows the linked song's
 * existence, Library approval, and lyric availability. Maps never gate playback.
 */
export function resolveArtworkSong(art: ArtworkRecord, songs: LibrarySong[], links: Record<string, ArtworkLink>): ArtworkResolution {
  const base = { artworkId: art.id, candidates: [] as SongCandidate[] };
  let songId: string | undefined;
  let method: LinkMethod | undefined;

  if (art.linkedSongId) {
    songId = art.linkedSongId;
    method = "explicit";
  } else if (links[art.id]) {
    songId = links[art.id].songId;
    method = links[art.id].method;
  }

  let song: LibrarySong | undefined;
  if (songId) {
    song = findSong(songs, songId);
    if (!song) return { ...base, readiness: "source-missing", songId, method, reason: "The linked Library song no longer exists. Link this artwork to a current song." };
  } else {
    const matches = exactIdentityMatches(art, songs);
    if (matches.length > 1) {
      return { ...base, readiness: "ambiguous", candidates: matches.map(toCandidate), reason: `${matches.length} Library songs share this artist and title. An admin must choose one.` };
    }
    if (matches.length === 0) {
      const title = normalizeIdentity(art.metadata.song);
      const near = songs.filter((s) => !isDeleted(s) && normalizeIdentity(titleOf(s)) === title);
      return { ...base, readiness: "link-needed", candidates: near.map(toCandidate), reason: "No Library song matches this artwork's artist and title exactly. An admin can link the lyrics." };
    }
    song = matches[0];
    songId = songIdOf(song);
    method = "unique-metadata";
  }

  const linked = { ...base, songId, song, method };
  if (!isApprovedSong(song)) return { ...linked, readiness: "approval-needed", reason: "The linked song's lyrics are not approved in the Library yet, so they can't play publicly." };
  if (lyricLineCount(song) === 0) return { ...linked, readiness: "source-missing", reason: "The linked Library song has no lyric lines to play." };
  return { ...linked, readiness: "ready-source", reason: "Linked to approved Library lyrics." };
}

// ── Link persistence (versioned, separate namespace) ─────────────────────────

type KV = Pick<Storage, "getItem" | "setItem">;
const kvOrLocal = (kv?: KV): KV | null => kv ?? (typeof localStorage !== "undefined" ? localStorage : null);

export function readArtworkLinks(kv?: KV): Record<string, ArtworkLink> {
  try {
    const parsed = JSON.parse(kvOrLocal(kv)?.getItem(ARTWORK_LINKS_KEY) ?? "{}");
    return parsed && parsed.version === 1 && parsed.links && typeof parsed.links === "object" ? parsed.links : {};
  } catch {
    return {};
  }
}

function writeAll(links: Record<string, ArtworkLink>, kv?: KV) {
  kvOrLocal(kv)?.setItem(ARTWORK_LINKS_KEY, JSON.stringify({ version: 1, links }));
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LINKS_EVENT));
}

/** Admin-confirmed links always save (replace). Automatic links never overwrite an existing link. */
export function saveArtworkLink(link: ArtworkLink, kv?: KV): boolean {
  const all = readArtworkLinks(kv);
  if (link.method === "unique-metadata" && all[link.artworkId]) return false;
  writeAll({ ...all, [link.artworkId]: link }, kv);
  return true;
}

export function removeArtworkLink(artworkId: string, kv?: KV) {
  const all = readArtworkLinks(kv);
  if (!all[artworkId]) return;
  delete all[artworkId];
  writeAll(all, kv);
}

/** Same-tab saves and cross-tab storage changes. */
export function subscribeArtworkLinks(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => e.key === ARTWORK_LINKS_KEY && cb();
  window.addEventListener(LINKS_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(LINKS_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

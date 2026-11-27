import { buildSourceOnlyCues } from "./buildSourceOnlyCues";
import { resolveArtworkSong, sourceRevisionOf, type ArtworkLink, type ArtworkResolution, type LibrarySong } from "./resolveArtworkSong";
import { validatePresentationCues } from "./validatePresentationCues";
import type { ArtworkRecord, GalleryEntry, PresentationRecord } from "./types";

export const ILLUSTRATIVE_CUE_MS = 2500;

/** A playable source-only record built entirely from the linked song's canonical lyrics. */
export function buildSourceOnlyRecord(art: ArtworkRecord, song: LibrarySong, resolution: ArtworkResolution): PresentationRecord {
  const { lines, cues } = buildSourceOnlyCues(song);
  return {
    id: art.id,
    number: art.number,
    format: art.format,
    status: "published",
    mode: "source-only",
    // Reader-facing identity comes from the linked canonical record.
    metadata: {
      artist: song.metadata?.artist || song.artist || art.metadata.artist,
      song: song.metadata?.song || song.title || art.metadata.song,
      project: song.metadata?.project,
    },
    art: art.art,
    lines,
    cues,
    zones: {},
    timing: { mode: "illustrative", cueMs: ILLUSTRATIVE_CUE_MS },
    source: {
      kind: "song-record",
      songId: resolution.songId,
      revision: sourceRevisionOf(song),
      linkMethod: resolution.method,
      note: "Approved Library lyrics; no artwork phrase map yet.",
    },
  };
}

/** Published (mapped) records play only when their cue map validates; otherwise they show as unavailable. */
export function gateMapped(record: PresentationRecord): GalleryEntry {
  const result = validatePresentationCues(record);
  if (result.valid) return record;
  const { id, number, format, metadata, art } = record;
  return {
    id, number, format, metadata, art, status: "preview", readiness: "source-missing",
    reason: "This study's cue map did not pass source-lock validation, so its synchronized reading is unavailable until it is corrected and re-approved.",
  };
}

/** Resolve every artwork independently against the Library and build its gallery entry. */
export function buildGalleryEntries(
  mapped: PresentationRecord[],
  artworks: ArtworkRecord[],
  songs: LibrarySong[],
  links: Record<string, ArtworkLink>,
): { entries: GalleryEntry[]; resolutions: ArtworkResolution[] } {
  const resolutions = artworks.map((art) => resolveArtworkSong(art, songs, links));
  const entries: GalleryEntry[] = mapped.map(gateMapped);
  artworks.forEach((art, i) => {
    const r = resolutions[i];
    if (r.readiness === "ready-source" && r.song) {
      const record = buildSourceOnlyRecord(art, r.song, r);
      if (validatePresentationCues(record).valid) return void entries.push(record);
      r.readiness = "source-missing";
      r.reason = "The linked song's lyrics could not be prepared for exact-source playback.";
    }
    const { id, number, format, metadata, art: image } = art;
    entries.push({
      id, number, format, metadata, art: image, status: "preview",
      readiness: r.readiness as Exclude<typeof r.readiness, "ready-mapped" | "ready-source">,
      songId: r.songId, reason: r.reason,
    });
  });
  return { entries, resolutions };
}

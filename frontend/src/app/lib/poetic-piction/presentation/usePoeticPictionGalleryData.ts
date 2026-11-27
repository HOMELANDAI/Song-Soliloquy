import { useCallback, useEffect, useMemo, useState } from "react";
import { useAnalyses } from "../../../store/AnalysisStore";
import { getAllSongAnalyses } from "../../songResolver";
import { UPLOADED_SONGS_KEY } from "../../uploadedSongStore";
import { MIDSOMMAR, POETIC_PICTION_ARTWORKS } from "../../../data/poetic-piction/gallery";
import { buildGalleryEntries } from "./galleryEntries";
import {
  readArtworkLinks,
  removeArtworkLink,
  saveArtworkLink,
  sourceRevisionOf,
  subscribeArtworkLinks,
  type LibrarySong,
} from "./resolveArtworkSong";

/**
 * Live gallery data: every artwork merged with the current Library. Re-resolves
 * when songs are imported/approved/removed (AnalysisStore), when links change
 * (same tab or another tab), and when another tab writes uploaded songs.
 * Unique exact matches are backfilled as saved links (idempotent, never
 * overwriting an existing link).
 */
export function usePoeticPictionGalleryData() {
  const { analyses } = useAnalyses();
  const [crossTab, setCrossTab] = useState<LibrarySong[] | null>(null);
  const [links, setLinks] = useState(() => readArtworkLinks());

  useEffect(() => setCrossTab(null), [analyses]);
  useEffect(() => subscribeArtworkLinks(() => setLinks(readArtworkLinks())), []);
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === UPLOADED_SONGS_KEY) setCrossTab(getAllSongAnalyses());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const songs: LibrarySong[] = crossTab ?? (analyses as LibrarySong[]);
  const { entries, resolutions } = useMemo(() => buildGalleryEntries([MIDSOMMAR], POETIC_PICTION_ARTWORKS, songs, links), [songs, links]);

  // Idempotent backfill of unique automatic matches.
  useEffect(() => {
    for (const r of resolutions) {
      if (r.method === "unique-metadata" && r.songId && r.song && !links[r.artworkId]) {
        saveArtworkLink({ artworkId: r.artworkId, songId: r.songId, method: "unique-metadata", linkedAt: new Date().toISOString(), sourceRevision: sourceRevisionOf(r.song) });
      }
    }
  }, [resolutions, links]);

  const link = useCallback(
    (artworkId: string, song: LibrarySong & { id?: string }) =>
      saveArtworkLink({ artworkId, songId: song.id || song.canonicalSlug || "", method: "admin-confirmed", linkedAt: new Date().toISOString(), sourceRevision: sourceRevisionOf(song) }),
    [],
  );
  const unlink = useCallback((artworkId: string) => removeArtworkLink(artworkId), []);

  return { entries, resolutions, songs, links, link, unlink };
}

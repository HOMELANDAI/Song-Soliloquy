import { DEMO_ANALYSES } from "../data/demoAnalyses";
import type { StoredSong } from "./songTypes";
import { normalizeSlug } from "./songSlug";

/** Convert the in-memory demo analyses into StoredSong records. */
export function getStaticSongs(): StoredSong[] {
  return DEMO_ANALYSES.map((a) => {
    const canonical = normalizeSlug(
      `${a.metadata.artist}-${a.metadata.song}`
    ) || a.id;

    return {
      ...a,
      slug: a.id,
      canonicalSlug: canonical,
      // id stays as-is (already a good slug in demo data)
      slugAliases: [
        ...(a.slug_aliases ?? []),
        // If canonical differs from id, keep id as an alias too
        ...(canonical !== a.id ? [a.id] : []),
      ].filter((s): s is string => typeof s === "string" && s.length > 0),
      title: a.metadata.song,
      artist: a.metadata.artist,
      createdAt: a.uploaded_at,
      updatedAt: a.uploaded_at,
      publication_status: "published" as const,
    };
  });
}

import type { StoredSong } from "./songTypes";

/**
 * The ONE place that generates a /song/... href.
 * Always uses canonicalSlug, falling back to slug, then id.
 * Never use a raw filename, importSlug, or any other field.
 */
export function getSongDetailHref(song: Pick<StoredSong, "canonicalSlug" | "slug" | "id">): string {
  const segment = song.canonicalSlug || song.slug || song.id;
  return `/song/${segment}`;
}

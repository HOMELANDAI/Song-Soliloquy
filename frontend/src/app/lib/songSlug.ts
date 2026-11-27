/** Lowercase, expand &→and, collapse non-alphanumeric runs to hyphens, trim. */
export function normalizeSlug(s: string): string {
  if (!s) return "";
  return s
    .toLowerCase()
    .replace(/&/g, " and ")            // & → "and" so "Skyzoo & Dumbo" → skyzoo-and-dumbo
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ── Junk stripping ────────────────────────────────────────────────────────────
// Applied in order — each removes a known engine-injected token from export filenames.

const JUNK_RE: RegExp[] = [
  // Longest patterns first (prevents partial matches)
  /[-_]song[-_]soliloquy[-_]breakdown/gi,
  /[-_]song[-_]soliloquy[-_]analysis/gi,
  /[-_]song[-_]soliloquy/gi,
  /[-_]soliloquy[-_]breakdown/gi,
  /[-_]soliloquy[-_]analysis/gi,
  /[-_]soliloquy/gi,
  /[-_]breakdown/gi,
  /[-_]analysis/gi,
  // Trailing base-36 timestamp suffix: 6–10 lowercase alphanum chars
  /-[a-z0-9]{6,10}$/i,
];

/**
 * Remove engine-injected tokens and slugify.
 * "ransom-tears-song-soliloquy-breakdown" → "ransom-tears"
 */
export function cleanFilenameSlug(filenameWithoutExt: string): string {
  let s = normalizeSlug(filenameWithoutExt);
  for (const re of JUNK_RE) s = s.replace(re, "").replace(/^-+|-+$/g, "");
  return s;
}

/**
 * Derive the canonical public URL slug.
 *
 * Strict priority (metadata wins over filename):
 *  1. metadata.slug / metadata.suggested_url_slug (explicit override)
 *  2. artist + song title (parsed metadata)
 *  3. Junk-stripped filename (fallback when metadata unavailable)
 *  4. Raw filename slug (last resort)
 *  5. Time-based fallback
 */
export function getCanonicalSongSlug(opts: {
  artist?: string;
  title?: string;
  suggestedSlug?: string;
  filename?: string;
}): string {
  const { artist, title, suggestedSlug, filename } = opts;

  // 1. Explicit slug from the breakdown file
  if (suggestedSlug?.trim()) {
    const s = normalizeSlug(suggestedSlug.trim());
    if (s) return s;
  }

  // 2. Artist + song title (primary metadata path)
  const a = artist?.trim();
  const t = title?.trim();
  if (a && t) {
    const s = normalizeSlug(`${a}-${t}`);
    if (s) return s;
  }
  // Partial: title only
  if (t && !a) {
    const s = normalizeSlug(t);
    if (s) return s;
  }

  // 3. Junk-stripped filename
  if (filename) {
    const base = filename.replace(/\.[^.]+$/, ""); // strip extension if present
    const cleaned = cleanFilenameSlug(base);
    if (cleaned) return cleaned;
    // 4. Raw filename slug
    const raw = normalizeSlug(base);
    if (raw) return raw;
  }

  // 5. Timestamp fallback
  return `song-${Date.now().toString(36)}`;
}

/** De-duplicated alias list excluding the canonical slug. */
export function buildSlugAliases(canonical: string, candidates: string[]): string[] {
  return [
    ...new Set(
      candidates
        .map((c) => normalizeSlug(c))
        .filter((s) => s.length > 0 && s !== canonical)
    ),
  ];
}

// ── Fuzzy token matching ──────────────────────────────────────────────────────

/** Noise tokens ignored during fuzzy matching. */
const NOISE = new Set([
  "song", "soliloquy", "breakdown", "analysis", "md", "markdown",
  "upload", "uploaded", "generated", "import", "the", "a", "an",
  "of", "in", "on", "at", "by", "for", "and", "or", "is", "was",
]);

/** Split a slug into meaningful tokens, discarding noise. */
export function significantTokens(s: string): string[] {
  return normalizeSlug(s)
    .split("-")
    .filter((t) => t.length > 1 && !NOISE.has(t));
}

/**
 * Return true if every significant token from `artist` AND from `title`
 * appears (as a substring) in the normalised `locator`.
 * This lets "skyzoo-dumbo-station-sing-comfortably-song-soliloquy-breakdown"
 * match a song with artist="Skyzoo" and title="Sing Comfortably".
 */
export function fuzzyMatchSong(
  locator: string,
  artist: string,
  title: string
): boolean {
  if (!artist && !title) return false;
  const normalized = normalizeSlug(locator);
  const artistTokens = significantTokens(artist);
  const titleTokens = significantTokens(title);

  // All artist tokens must appear in the locator
  if (artistTokens.length > 0 && !artistTokens.every((t) => normalized.includes(t))) {
    return false;
  }
  // All title tokens must appear in the locator
  if (titleTokens.length > 0 && !titleTokens.every((t) => normalized.includes(t))) {
    return false;
  }
  // At least one side must have had tokens to match
  return artistTokens.length > 0 || titleTokens.length > 0;
}

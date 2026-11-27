import type { ThemeId } from "./themeTypes";

export const THEME_STORAGE_KEY = "song-soliloquy.themePreference.v1";

export const DEFAULT_THEME: ThemeId = "midnight-rose-chrome";

export const themeRegistry = {
  "midnight-rose-chrome": {
    id: "midnight-rose-chrome" as ThemeId,
    label: "Midnight Rose",
    fullLabel: "Midnight Matte / Rose Chrome",
    shortLabel: "MR",
    description: "Deep matte midnight-blue with rose-gold and chrome accents.",
    bestFor: ["Live Studio", "OBS overlays", "Presentation Mode", "Song Detail"],
    /** CSS data-theme attribute value */
    dataTheme: "midnight-rose-chrome",
    /** Accent swatch for the toggle preview */
    swatchColor: "#B76E79",
    bgColor: "#030B1A",
  },
  "noir-gold-archive": {
    id: "noir-gold-archive" as ThemeId,
    label: "Noir Gold",
    fullLabel: "Noir Gold Archive",
    shortLabel: "NG",
    description: "Near-black, charcoal, parchment, and burnished gold archival style.",
    bestFor: ["Long-form reading", "Research Vault", "NotebookLM", "Archive"],
    dataTheme: "noir-gold-archive",
    swatchColor: "#C9A44C",
    bgColor: "#050505",
  },
} as const;

export type RegisteredTheme = typeof themeRegistry[keyof typeof themeRegistry];

export function getThemeMeta(id: ThemeId): RegisteredTheme {
  return themeRegistry[id as keyof typeof themeRegistry] ?? themeRegistry["midnight-rose-chrome"];
}

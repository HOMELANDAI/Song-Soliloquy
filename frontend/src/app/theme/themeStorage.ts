import type { ThemePreference } from "./themeTypes";
import { DEFAULT_PREFERENCE } from "./themeTypes";
import { DEFAULT_THEME, THEME_STORAGE_KEY } from "./themeRegistry";

export function loadThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCE };
    return { ...DEFAULT_PREFERENCE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PREFERENCE };
  }
}

export function saveThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(pref));
  } catch {}
}

/** Apply the app theme to the document root immediately (no React needed). */
export function applyThemeToDOM(pref: ThemePreference): void {
  const html = document.documentElement;
  html.dataset.theme = pref.appTheme;
  html.dataset.motion = pref.motionMode;
}

/** Quick read of just the appTheme — useful for SSR/pre-render fallback. */
export function readAppTheme(): string {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw);
    return parsed.appTheme ?? DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ThemeId, ThemePreference, MotionMode } from "./themeTypes";
import { DEFAULT_PREFERENCE } from "./themeTypes";
import {
  loadThemePreference,
  saveThemePreference,
  applyThemeToDOM,
} from "./themeStorage";

// ── Context ───────────────────────────────────────────────────────────────────

interface ThemeCtx {
  preference: ThemePreference;
  setAppTheme: (id: ThemeId) => void;
  setOverlayTheme: (id: ThemeId) => void;
  setPresentationTheme: (id: ThemeId) => void;
  setMotionMode: (mode: MotionMode) => void;
  toggleAppTheme: () => void;
  resetToDefault: () => void;
}

const Ctx = createContext<ThemeCtx | null>(null);

// ── Provider ──────────────────────────────────────────────────────────────────

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>(() => {
    const pref = loadThemePreference();
    // Apply immediately during render to avoid flash-of-wrong-theme
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = pref.appTheme;
      document.documentElement.dataset.motion = pref.motionMode;
    }
    return pref;
  });

  // Keep DOM in sync on any subsequent change.
  useEffect(() => {
    applyThemeToDOM(preference);
    saveThemePreference(preference);
  }, [preference.appTheme, preference.motionMode]);

  const patch = useCallback((update: Partial<ThemePreference>) => {
    setPreference((prev) => ({
      ...prev,
      ...update,
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const setAppTheme = useCallback((id: ThemeId) => patch({ appTheme: id }), [patch]);
  const setOverlayTheme = useCallback((id: ThemeId) => patch({ overlayTheme: id }), [patch]);
  const setPresentationTheme = useCallback((id: ThemeId) => patch({ presentationTheme: id }), [patch]);
  const setMotionMode = useCallback((mode: MotionMode) => patch({ motionMode: mode }), [patch]);

  const toggleAppTheme = useCallback(() => {
    setPreference((prev) => ({
      ...prev,
      appTheme: prev.appTheme === "midnight-rose-chrome"
        ? "noir-gold-archive"
        : "midnight-rose-chrome",
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const resetToDefault = useCallback(() => {
    setPreference({ ...DEFAULT_PREFERENCE, updatedAt: new Date().toISOString() });
  }, []);

  const value = useMemo<ThemeCtx>(
    () => ({
      preference,
      setAppTheme,
      setOverlayTheme,
      setPresentationTheme,
      setMotionMode,
      toggleAppTheme,
      resetToDefault,
    }),
    [preference, setAppTheme, setOverlayTheme, setPresentationTheme, setMotionMode, toggleAppTheme, resetToDefault]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useSongSoliloquyTheme(): ThemeCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSongSoliloquyTheme must be used within ThemeProvider");
  return ctx;
}

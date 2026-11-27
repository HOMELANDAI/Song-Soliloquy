export type ThemeId = "midnight-rose-chrome" | "noir-gold-archive" | "custom";

export type MotionMode = "full" | "reduced" | "static";

export interface ThemePreference {
  /** Theme applied to the normal web app. */
  appTheme: ThemeId;
  /** Theme applied in Presentation Mode. */
  presentationTheme: ThemeId;
  /** Theme used by OBS Browser Source overlays — lockable during a live stream. */
  overlayTheme: ThemeId;
  motionMode: MotionMode;
  /** When true, sync to Supabase user profile on next auth. */
  syncWithProfile: boolean;
  updatedAt: string;
}

export const DEFAULT_PREFERENCE: ThemePreference = {
  appTheme: "midnight-rose-chrome",
  presentationTheme: "midnight-rose-chrome",
  overlayTheme: "midnight-rose-chrome",
  motionMode: "full",
  syncWithProfile: false,
  updatedAt: new Date().toISOString(),
};

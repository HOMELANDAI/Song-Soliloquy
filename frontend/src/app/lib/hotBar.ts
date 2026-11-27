/** Hottest-bar rating at which badges glow and pulse (home carousel, library cards, diagnostics). */
export const HOT_BAR_THRESHOLD = 97;

export const isEliteScore = (score: number) => score >= HOT_BAR_THRESHOLD;

/** 98: smoke rises off the rating badge. */
export const SMOKE_THRESHOLD = 98;
/** 99+: heavier smoke plus a flashing red ambient light under the card. */
export const INFERNO_THRESHOLD = 99;

export type HeatTier = "smoke" | "inferno";

/** Heat effects for a displayed hottest-bar score, or null below 98. */
export function heatTier(score: number): HeatTier | null {
  if (score >= INFERNO_THRESHOLD) return "inferno";
  if (score >= SMOKE_THRESHOLD) return "smoke";
  return null;
}

/** 100: the score's box itself pulses red from the inside, on top of the 99+ number effect. */
export const PERFECT_THRESHOLD = 100;

import type { CSSProperties } from "react";
import type { HeatTier } from "../../lib/hotBar";

type Wisp = { delay: number; drift: number; scale: number; dur: number; x: number };

// Deterministic wisps so the plume looks organic without re-randomizing each render.
const SMOKE: Wisp[] = [
  { delay: 0, drift: -10, scale: 2.1, dur: 3.2, x: -6 },
  { delay: 0.7, drift: 8, scale: 2.4, dur: 3.6, x: 4 },
  { delay: 1.4, drift: -4, scale: 1.9, dur: 3.0, x: 0 },
  { delay: 2.1, drift: 12, scale: 2.6, dur: 3.8, x: 7 },
  { delay: 2.7, drift: -14, scale: 2.2, dur: 3.4, x: -9 },
];
const INFERNO: Wisp[] = [
  ...SMOKE,
  { delay: 0.35, drift: 16, scale: 2.9, dur: 3.3, x: 10 },
  { delay: 1.05, drift: -18, scale: 3.0, dur: 3.9, x: -12 },
  { delay: 1.75, drift: 2, scale: 3.2, dur: 3.5, x: 2 },
  { delay: 2.45, drift: -6, scale: 2.7, dur: 3.1, x: -3 },
];

/** Smoke rising off a rating badge. Place inside a `position: relative` badge. */
export function HeatSmoke({ tier }: { tier: HeatTier }) {
  const wisps = tier === "inferno" ? INFERNO : SMOKE;
  return (
    <span className="ss-smoke" data-tier={tier} aria-hidden>
      {wisps.map((w, i) => (
        <i
          key={i}
          style={
            {
              "--d": `${w.delay}s`,
              "--dur": `${w.dur}s`,
              "--drift": `${w.drift}px`,
              "--s": w.scale,
              left: `${w.x}px`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}

import { useCallback, useState } from "react";

/**
 * Faint light streaks falling the full height of the viewport, behind all page
 * content. Exactly three slots exist, so no more than three streaks can ever be
 * on screen; distinct cycle lengths and start delays keep them staggered. Each
 * slot picks a new column and length between falls (while invisible). Colors
 * come from the active skin's --ss-fx-* tokens.
 */
const SLOTS = [
  { duration: 10, delay: 0.8 },
  { duration: 12.5, delay: 4.4 },
  { duration: 15, delay: 8.2 },
] as const;

type Streak = { left: number; height: number };

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** New column kept clear of the other slots so concurrent streaks never pair up. */
function pickStreak(others: number[]): Streak {
  let left = rand(3, 97);
  for (let i = 0; i < 8 && others.some((o) => Math.abs(left - o) < 16); i++) {
    left = rand(3, 97);
  }
  return { left, height: rand(260, 460) };
}

export function PageStreaks() {
  const [streaks, setStreaks] = useState<Streak[]>(() =>
    SLOTS.reduce<Streak[]>((acc) => [...acc, pickStreak(acc.map((s) => s.left))], []),
  );

  const reroll = useCallback((index: number) => {
    setStreaks((prev) =>
      prev.map((s, i) =>
        i === index ? pickStreak(prev.filter((_, j) => j !== index).map((o) => o.left)) : s,
      ),
    );
  }, []);

  return (
    <div aria-hidden className="ss-streaks pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {SLOTS.map((slot, i) => (
        <span
          key={i}
          className="ss-streak"
          style={{
            left: `${streaks[i].left}%`,
            height: `${streaks[i].height}px`,
            animationDuration: `${slot.duration}s`,
            animationDelay: `${slot.delay}s`,
          }}
          onAnimationIteration={() => reroll(i)}
        />
      ))}
    </div>
  );
}

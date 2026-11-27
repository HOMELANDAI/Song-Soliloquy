import { useCallback, useEffect, useState } from "react";

export const PLAYBACK_SPEEDS = [0.65, 1, 1.5, 2] as const;

/**
 * The single transport clock for a presentation. One timeout at a time; it is
 * cleared on every state change and on unmount, so timers never accumulate.
 * Reaching the last cue stops (holding it) — Replay starts from cue 1.
 */
export function usePoeticPictionPlayback(cueCount: number, cueMs: number) {
  const last = Math.max(0, cueCount - 1);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setIndex((i) => Math.min(last, i + 1)), cueMs / speed);
    return () => window.clearTimeout(id);
  }, [playing, index, speed, last, cueMs]);

  const play = useCallback(() => {
    setIndex((i) => (i >= last ? 0 : i));
    setPlaying(true);
  }, [last]);
  const pause = useCallback(() => setPlaying(false), []);
  /** Seek/step/line-click: pauses, as in the reference demo. */
  const seek = useCallback(
    (i: number) => {
      setPlaying(false);
      setIndex(Math.max(0, Math.min(last, i)));
    },
    [last],
  );
  const replay = useCallback(() => {
    setIndex(0);
    setPlaying(true);
  }, []);
  const reset = useCallback(() => {
    setPlaying(false);
    setIndex(0);
  }, []);

  return { index, playing, speed, setSpeed, play, pause, seek, replay, reset, atEnd: index >= last };
}

export const formatClock = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

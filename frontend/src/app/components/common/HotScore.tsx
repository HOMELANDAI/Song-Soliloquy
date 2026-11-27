import { INFERNO_THRESHOLD, PERFECT_THRESHOLD } from "../../lib/hotBar";

/** Hottest-bar score number: 99+ pulses red and jitters. */
export function HotScore({ score }: { score: number }) {
  if (!(score >= INFERNO_THRESHOLD)) return <>{score}</>;
  return (
    <span className="ss-score-hot" title={score >= PERFECT_THRESHOLD ? "Perfect score" : "Elite score"}>
      {score}
    </span>
  );
}

/** At 100, drop inside a `relative` box with rounded corners: the box pulses red from within. */
export function PerfectBoxPulse({ score }: { score: number }) {
  return score >= PERFECT_THRESHOLD ? <span className="ss-score-box-pulse" aria-hidden /> : null;
}

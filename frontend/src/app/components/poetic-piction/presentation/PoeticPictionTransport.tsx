import type { CSSProperties } from "react";
import { PLAYBACK_SPEEDS } from "../../../lib/poetic-piction/presentation/usePoeticPictionPlayback";

const pad = (n: number) => String(n).padStart(2, "0");

export function PoeticPictionTransport({
  index,
  count,
  lineIndex,
  lineCount,
  phase,
  clock,
  playing,
  atEnd,
  speed,
  connection,
  onPrev,
  onNext,
  onToggle,
  onReplay,
  onSeek,
  onSpeed,
}: {
  index: number;
  count: number;
  lineIndex: number;
  lineCount: number;
  phase: string;
  clock: string;
  playing: boolean;
  atEnd: boolean;
  speed: number;
  connection: string;
  onPrev: () => void;
  onNext: () => void;
  onToggle: () => void;
  onReplay: () => void;
  onSeek: (i: number) => void;
  onSpeed: (s: number) => void;
}) {
  const progress = count > 1 ? (100 * index) / (count - 1) : 0;
  const playLabel = playing ? "PAUSE" : atEnd ? "REPLAY" : "PLAY";
  return (
    <div className="ppx-control-wrap">
      <div className="ppx-cue-status">
        <span>
          LINE {pad(lineIndex + 1)} / {lineCount}
        </span>
        <b>{phase.toUpperCase()}</b>
        <span>{clock}</span>
      </div>
      <input
        className="ppx-seek"
        type="range"
        min={0}
        max={Math.max(0, count - 1)}
        value={index}
        aria-label="Seek to a highlighted lyric phrase"
        style={{ "--progress": `${progress}%` } as CSSProperties}
        onChange={(e) => onSeek(Number(e.target.value))}
      />
      <div className="ppx-transport">
        <div className="ppx-button-row">
          <button type="button" className="ppx-icon-btn" aria-label="Previous phrase" onClick={onPrev}>
            ⟵
          </button>
          <button
            type="button"
            className="ppx-icon-btn ppx-play"
            aria-label={playing ? "Pause presentation" : atEnd ? "Replay presentation" : "Play presentation"}
            onClick={onToggle}
          >
            {playLabel}
          </button>
          <button type="button" className="ppx-icon-btn" aria-label="Next phrase" onClick={onNext}>
            ⟶
          </button>
          <button type="button" className="ppx-icon-btn" aria-label="Replay from start" onClick={onReplay}>
            ↺
          </button>
        </div>
        <select className="ppx-speed" aria-label="Playback speed" value={speed} onChange={(e) => onSpeed(Number(e.target.value))}>
          {PLAYBACK_SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s === 1 ? "1× SPEED" : `${s}×`}
            </option>
          ))}
        </select>
        <div className="ppx-audio-note">
          ILLUSTRATIVE TIMING
          <br />
          NO AUDIO SYNC
        </div>
      </div>
      <div className="ppx-connection" aria-live="polite">
        {connection}
      </div>
    </div>
  );
}

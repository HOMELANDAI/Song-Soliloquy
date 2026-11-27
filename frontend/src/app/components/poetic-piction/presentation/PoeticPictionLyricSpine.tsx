import { Fragment, type Ref } from "react";
import { lineSegments } from "../../../lib/poetic-piction/presentation/lineMarks";
import type { PresentationCue, PresentationLine } from "../../../lib/poetic-piction/presentation/types";

const CLASS = { current: "ppx-current-mark", visited: "ppx-visited-mark", paired: "ppx-paired-mark" } as const;

/**
 * Every source line, verbatim and in order, with numeric line identifiers. Only
 * source words receive marks; each line occurrence is addressed by index so
 * identical lines never share a highlight.
 */
export function PoeticPictionLyricSpine({
  song,
  lines,
  cues,
  index,
  finished,
  sectionLabel,
  onLine,
  scrollRef,
  finishLabel = "END OF VERSE",
}: {
  song: string;
  lines: PresentationLine[];
  cues: PresentationCue[];
  index: number;
  finished: boolean;
  sectionLabel: string;
  onLine: (lineIndex: number) => void;
  scrollRef: Ref<HTMLDivElement>;
  finishLabel?: string;
}) {
  const activeLine = cues[index]?.lineIndex;
  // Library-source lines carry their canonical sections; the reference fixture has none.
  const sectioned = lines.some((l) => l.section !== undefined);
  return (
    <div
      ref={scrollRef}
      className="ppx-lyric-scroll"
      tabIndex={0}
      aria-label={`Full supplied ${song} lyrics; select a line to jump to its first visual match`}
    >
      <div className="ppx-lyric-title">
        {sectioned ? <>LIBRARY SOURCE &nbsp; — &nbsp; EXACT WORDING</> : <>[{sectionLabel.toUpperCase()}] &nbsp; — &nbsp; EXACT SOURCE WORDING</>}
      </div>
      <div>
        {lines.map((line, i) => (
          <Fragment key={line.id}>
          {sectioned && line.section && (i === 0 || lines[i - 1].sectionIndex !== line.sectionIndex) && (
            <div className="ppx-section-head">[{line.section.toUpperCase()}]</div>
          )}
          <button
            type="button"
            id={`ppx-line-${i}`}
            data-line-id={line.id}
            className={`ppx-lyric-line${activeLine === i ? " active" : ""}`}
            aria-current={activeLine === i ? "true" : "false"}
            aria-label={`Jump to line ${i + 1}: ${line.text}`}
            onClick={() => onLine(i)}
          >
            <span className="ppx-line-n">{String(i + 1).padStart(2, "0")}</span>
            <span className="ppx-line-t">
              {lineSegments(line.text, i, cues, index).map((seg, k) =>
                seg.kind === "plain" ? (
                  <span key={k}>{seg.text}</span>
                ) : (
                  <span
                    key={k}
                    id={seg.kind === "current" ? "ppx-active-word" : undefined}
                    className={CLASS[seg.kind]}
                    title={seg.kind === "paired" ? "Paired phrase" : undefined}
                  >
                    {seg.text}
                  </span>
                ),
              )}
            </span>
          </button>
          </Fragment>
        ))}
      </div>
      <div className={`ppx-finish${finished ? " done" : ""}`}>{finishLabel} · SELECT REPLAY TO BEGIN AGAIN</div>
    </div>
  );
}

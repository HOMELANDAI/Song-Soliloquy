// Lyric Spine — renders exact selected lines with phrase-level semantic marks.
// Text is never modified: marks split the ORIGINAL string into segments, and
// every label/letter sits in ::after pseudo content or outside the quotation.
import { Fragment, type CSSProperties } from 'react';
import { PP, rhymeColor } from '../../lib/poetic-piction/registry';
import type { Mark } from './board/boardModel';

type Segment = { text: string; marks: Mark[] };

/**
 * Split ONE canonical line occurrence into segments. A mark applies only when it
 * names this exact lineIndex and its UTF-16 slice is verbatim — identical text on
 * another line, or an earlier copy of the phrase, is never highlighted instead.
 */
export function segmentLine(line: string, marks: Mark[], lineIndex: number): Segment[] {
  const ranges = marks
    .filter((m) => m.lineIndex === lineIndex && m.line === line && m.phrase && line.slice(m.start, m.start + m.phrase.length) === m.phrase)
    .map((m) => ({ m, start: m.start, end: m.start + m.phrase.length }));
  const cuts = new Set<number>([0, line.length]);
  ranges.forEach((r) => { cuts.add(r.start); cuts.add(r.end); });
  const points = [...cuts].sort((a, b) => a - b);
  const segs: Segment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    if (a === b) continue;
    segs.push({ text: line.slice(a, b), marks: ranges.filter((r) => r.start <= a && r.end >= b).map((r) => r.m) });
  }
  return segs;
}

function segStyle(marks: Mark[], focusId: string | null): CSSProperties {
  const s: CSSProperties = {};
  const shadows: string[] = [];
  const fig = marks.find((m) => m.kind === 'figurative');
  const ent = marks.find((m) => m.kind === 'entendre');
  const snd = marks.find((m) => m.kind === 'sound');
  const ref = marks.find((m) => m.kind === 'reference');
  const img = marks.find((m) => m.kind === 'image');
  if (fig) s.background = `${PP.figurative}38`;
  if (ent) {
    s.textDecorationLine = 'underline';
    s.textDecorationStyle = ent.draft ? 'dashed' : 'double';
    s.textDecorationColor = PP.entendre;
    s.textDecorationThickness = 3;
    s.textUnderlineOffset = '0.22em';
  }
  if (snd) shadows.push(`inset 0 -0.14em 0 ${rhymeColor(snd.family ?? '')}`);
  if (ref && !ent) {
    s.textDecorationLine = 'underline';
    s.textDecorationStyle = 'dotted';
    s.textDecorationColor = PP.connection;
    s.textDecorationThickness = 3;
    s.textUnderlineOffset = '0.22em';
  }
  if (img && !snd) shadows.push(`inset 0 -2px 0 ${PP.lyric}99`);
  if (shadows.length) s.boxShadow = shadows.join(', ');
  if (focusId && marks.length && !marks.some((m) => m.id === focusId)) s.opacity = 0.45;
  return s;
}

export function LyricSpine({
  lines,
  lineIndexes,
  marks,
  fontSize,
  focusId = null,
  onMarkClick,
  align = 'left',
  gaps,
}: {
  lines: string[];
  /** Canonical lineIndex for each displayed line (parallel to `lines`). */
  lineIndexes: number[];
  marks: Mark[];
  fontSize: number;
  focusId?: string | null;
  onMarkClick?: (id: string) => void;
  align?: 'left' | 'center';
  /** Explicit gap markers: line index -> omitted line count before it. */
  gaps?: Record<number, number>;
}) {
  return (
    <blockquote
      data-spine
      style={{
        margin: 0,
        fontFamily: 'var(--font-display)',
        fontSize,
        lineHeight: 1.5,
        color: PP.lyric,
        textAlign: align,
        letterSpacing: '-0.005em',
      }}
    >
      {lines.map((line, i) => (
        <Fragment key={i}>
          {gaps?.[i] ? (
            <div aria-label={`${gaps[i]} lines omitted`} style={{ fontFamily: 'var(--font-mono)', fontSize: 22, color: PP.secondary, letterSpacing: '0.2em', margin: '6px 0' }}>
              ⋯ {gaps[i]} LINE{gaps[i] > 1 ? 'S' : ''} OMITTED
            </div>
          ) : null}
          <p data-line-index={i} data-source-line={lineIndexes[i]} style={{ margin: 0 }}>
            {segmentLine(line, marks, lineIndexes[i]).map((seg, j) => {
              if (!seg.marks.length) return <Fragment key={j}>{seg.text}</Fragment>;
              const snd = seg.marks.find((m) => m.kind === 'sound');
              return (
                <span
                  key={j}
                  data-marks={seg.marks.map((m) => m.id).join(' ')}
                  data-family={snd?.family}
                  onClick={onMarkClick ? () => onMarkClick(seg.marks[0].id) : undefined}
                  className={snd ? 'pp-family' : undefined}
                  style={{
                    ...segStyle(seg.marks, focusId),
                    borderRadius: 4,
                    cursor: onMarkClick ? 'pointer' : undefined,
                    transition: 'opacity 200ms',
                    position: 'relative',
                    ['--pp-family' as string]: snd ? rhymeColor(snd.family ?? '') : undefined,
                  }}
                >
                  {seg.text}
                </span>
              );
            })}
          </p>
        </Fragment>
      ))}
    </blockquote>
  );
}

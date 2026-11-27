import { useLayoutEffect, useRef, useState } from 'react';
import { PP } from '../../../lib/poetic-piction/registry';
import { BoardEmpty, BoardShell, mono } from '../board/BoardShell';
import { LyricSpine } from '../LyricSpine';
import { boardData, connectionEnd, lineGaps, linesPerPanel, lyricSize, type BoardProps } from '../board/boardModel';

const TYPE_LABEL = { 'setup-payoff': 'Setup → Payoff', continuation: 'Continuation', contrast: 'Contrast', callback: 'Callback' } as const;
const TYPE_DASH = { 'setup-payoff': undefined, continuation: '2 8', contrast: '14 8', callback: '4 4 14 4' } as const;

type Bracket = { id: string; y1: number; y2: number; x: number; label: string; dash?: string; confirmed: boolean };

export function BarConnectionsView({ study, source, frame, page, focusId, onFocus }: BoardProps) {
  const per = linesPerPanel(study.canvasId);
  const lines = study.exactExcerpt.slice(page * per, page * per + per);
  const d = boardData(study, source, frame.layers);
  const show = frame.layers.includes('connections');
  const conns = show ? study.connections.filter((c) => c.state !== 'rejected') : [];
  const root = useRef<HTMLDivElement>(null);
  const [brackets, setBrackets] = useState<Bracket[]>([]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const k = r.width / el.offsetWidth || 1;
    // Endpoints resolve to a canonical lineIndex — never the first line with equal text.
    const yOf = (line: string, index?: number) => {
      const idx = connectionEnd(study, line, index);
      const p = idx !== null ? el.querySelector(`[data-source-line="${idx}"]`) : null;
      if (!p) return null;
      const b = p.getBoundingClientRect();
      return ((b.top + b.bottom) / 2 - r.top) / k;
    };
    setBrackets(
      conns.flatMap((c, i) => {
        const y1 = yOf(c.fromLine, c.fromIndex);
        const y2 = yOf(c.toLine, c.toIndex);
        if (y1 == null || y2 == null) return [];
        return [{ id: c.id, y1: Math.min(y1, y2), y2: Math.max(y1, y2), x: 64 - (i % 3) * 20, label: TYPE_LABEL[c.type], dash: TYPE_DASH[c.type], confirmed: c.state === 'accepted' }];
      })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(conns), JSON.stringify(lines), study.canvasId]);

  return (
    <BoardShell study={study} rightMeta={Math.ceil(study.exactExcerpt.length / per) > 1 ? <span>Panel {page + 1}/{Math.ceil(study.exactExcerpt.length / per)}</span> : undefined}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 48, paddingBlock: 40 }}>
        <div ref={root} style={{ position: 'relative', paddingLeft: 110 }}>
          <svg aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: 110, height: '100%', overflow: 'visible' }}>
            {brackets.map((b) => (
              <g key={b.id} stroke={PP.connection} fill={PP.connection} opacity={focusId && focusId !== b.id ? 0.3 : b.confirmed ? 1 : 0.55}>
                <path d={`M90,${b.y1} H${b.x} V${b.y2} H90`} fill="none" strokeWidth={2.5} strokeDasharray={b.dash} />
                <path d={`M80,${b.y2 - 7} L92,${b.y2} L80,${b.y2 + 7}`} fill="none" strokeWidth={2.5} />
              </g>
            ))}
          </svg>
          <LyricSpine lines={lines} lineIndexes={study.sourceLines.slice(page * per, page * per + per).map((r) => r.lineIndex)} marks={d.marks} fontSize={lyricSize(lines.length, study.canvasId)} gaps={lineGaps(study, page * per, lines.length)} />
        </div>
        {show && conns.length === 0 && <BoardEmpty>No creator-confirmed bar connections yet.</BoardEmpty>}
        {conns.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: study.canvasId === 'landscape' ? 'repeat(3, 1fr)' : '1fr', gap: 18 }}>
            {conns.map((c) => (
              <button key={c.id} type="button" onClick={onFocus ? () => onFocus(focusId === c.id ? null : c.id) : undefined} style={{ all: 'unset', cursor: onFocus ? 'pointer' : 'default', borderLeft: `3px ${c.state === 'accepted' ? 'solid' : 'dashed'} ${PP.connection}`, paddingLeft: 20, opacity: focusId && focusId !== c.id ? 0.4 : 1 }}>
                <div style={{ ...mono, fontSize: 18, color: PP.connection }}>{TYPE_LABEL[c.type]}{c.state !== 'accepted' ? ' · Unconfirmed' : ''}</div>
                <div style={{ fontSize: 24, lineHeight: 1.4, color: PP.secondary, marginTop: 6 }}>{c.explanation}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </BoardShell>
  );
}

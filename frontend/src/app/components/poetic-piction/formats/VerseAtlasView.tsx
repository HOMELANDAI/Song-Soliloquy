import { Fragment } from 'react';
import { PP } from '../../../lib/poetic-piction/registry';
import { BoardEmpty, BoardShell, mono } from '../board/BoardShell';
import { LyricSpine } from '../LyricSpine';
import { boardData, connectionEnd, deviceLabel, lineGaps, linesPerPanel, type BoardProps } from '../board/boardModel';

export function VerseAtlasView({ study, source, frame, page, focusId, onFocus }: BoardProps) {
  const per = linesPerPanel(study.canvasId);
  const offset = page * per;
  const lines = study.exactExcerpt.slice(offset, offset + per);
  const refs = study.sourceLines.slice(offset, offset + per);
  const d = boardData(study, source, frame.layers);
  const panels = Math.ceil(study.exactExcerpt.length / per);
  const gaps = lineGaps(study, offset, lines.length);

  // Recurring supported devices only — counted across the whole excerpt.
  const counts = new Map<string, number>();
  d.figurative.forEach((f) => counts.set(deviceLabel(f.type), (counts.get(deviceLabel(f.type)) ?? 0) + 1));
  const recurring = [...counts].filter(([, n]) => n > 1);
  const showFig = frame.layers.includes('figurative-language');
  const zoneAt = (lineIndex: number) => (study.zones ?? []).find((z) => z.lineIndex === lineIndex);
  const connCount = (lineIndex: number) => frame.layers.includes('connections') ? study.connections.filter((c) => c.state === 'accepted' && (connectionEnd(study, c.fromLine, c.fromIndex) === lineIndex || connectionEnd(study, c.toLine, c.toIndex) === lineIndex)).length : 0;

  return (
    <BoardShell study={study} padding={72} rightMeta={<span>{panels > 1 ? `Panel ${page + 1}/${panels}` : 'Verse atlas'}</span>}>
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '200px minmax(0,1fr) 220px', columnGap: 32, alignContent: 'center', paddingBlock: 32 }}>
        {lines.map((line, i) => {
          const z = zoneAt(refs[i]?.lineIndex ?? -1);
          const figs = showFig ? d.figurative.filter((f) => f.lineIndex === refs[i]?.lineIndex) : [];
          const cc = connCount(refs[i]?.lineIndex ?? -1);
          return (
            <Fragment key={i}>
              {gaps[i] ? <div style={{ gridColumn: '1 / -1', ...mono, fontSize: 18, color: PP.secondary, padding: '6px 0' }}>⋯ {gaps[i]} line{gaps[i] > 1 ? 's' : ''} omitted</div> : null}
              <div style={{ ...mono, fontSize: 16, color: PP.figurative, paddingTop: 16, borderTop: z ? `2px solid ${PP.figurative}` : undefined }}>{z?.label ?? (i === 0 ? refs[i]?.section : '')}</div>
              <div style={{ borderTop: z ? `2px solid ${PP.figurative}33` : undefined, paddingTop: z ? 8 : 0 }}>
                <LyricSpine lines={[line]} lineIndexes={[refs[i]?.lineIndex ?? -1]} marks={d.marks} fontSize={study.canvasId === 'landscape' ? 40 : 42} focusId={focusId} onMarkClick={onFocus ? (id) => onFocus(focusId === id ? null : id) : undefined} />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignContent: 'center' }}>
                {figs.map((f) => <span key={f.key} style={{ ...mono, letterSpacing: '0.08em', fontSize: 15, color: PP.figurative, border: `1.5px solid ${PP.figurative}88`, borderRadius: 4, padding: '3px 8px' }}>{deviceLabel(f.type)}</span>)}
                {cc > 0 && <span style={{ ...mono, letterSpacing: '0.08em', fontSize: 15, color: PP.connection, border: `1.5px dashed ${PP.connection}88`, borderRadius: 4, padding: '3px 8px' }}>↔ {cc}</span>}
              </div>
            </Fragment>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'center', marginBottom: 28 }}>
        {showFig && d.figurative.length === 0 && <BoardEmpty>No figurative-language detections stored for this excerpt.</BoardEmpty>}
        {recurring.length > 0 && <span style={{ ...mono, fontSize: 18, color: PP.secondary }}>Recurring</span>}
        {recurring.map(([label, n]) => <span key={label} style={{ ...mono, fontSize: 18, color: PP.figurative }}>{label} ×{n}</span>)}
      </div>
    </BoardShell>
  );
}

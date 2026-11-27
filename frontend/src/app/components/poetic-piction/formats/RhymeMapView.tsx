import { PP, rhymeColor } from '../../../lib/poetic-piction/registry';
import { BoardEmpty, BoardShell, mono } from '../board/BoardShell';
import { LyricSpine } from '../LyricSpine';
import { boardData, lineGaps, linesPerPanel, lyricSize, type BoardProps } from '../board/boardModel';

export function RhymeMapView({ study, source, frame, page, focusId, onFocus }: BoardProps) {
  const per = linesPerPanel(study.canvasId);
  const lines = study.exactExcerpt.slice(page * per, page * per + per);
  const d = boardData(study, source, frame.lyric ? frame.layers : []);
  const families = [...new Set(study.soundSpans.map((s) => s.family))].sort();
  const showSound = frame.layers.includes('sound');

  return (
    <BoardShell study={study} rightMeta={<span>{Math.ceil(study.exactExcerpt.length / per) > 1 ? `Panel ${page + 1}/${Math.ceil(study.exactExcerpt.length / per)}` : 'Sound map'}</span>}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 56, paddingBlock: 48 }}>
        <div style={{ paddingTop: 20 }}>
          <LyricSpine lines={lines} lineIndexes={study.sourceLines.slice(page * per, page * per + per).map((r) => r.lineIndex)} marks={d.marks} fontSize={lyricSize(lines.length, study.canvasId)} gaps={lineGaps(study, page * per, lines.length)} focusId={focusId} onMarkClick={onFocus ? (id) => onFocus(focusId === id ? null : id) : undefined} />
        </div>
        {showSound && (families.length === 0 ? (
          <BoardEmpty>No confirmed sound map yet.</BoardEmpty>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20 }}>
            {families.map((fam) => {
              const spans = study.soundSpans.filter((s) => s.family === fam);
              const verified = spans.every((s) => s.audioVerified);
              return (
                <div key={fam} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', borderRadius: 10, border: `2px ${verified ? 'solid' : 'dashed'} ${rhymeColor(fam)}` }}>
                  <span style={{ ...mono, letterSpacing: 0, fontSize: 30, fontWeight: 700, width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: 6, background: rhymeColor(fam), color: PP.bg }}>{fam}</span>
                  <div>
                    <div style={{ fontSize: 24, color: PP.lyric }}>{spans.map((s) => s.phrase).join(' / ')}</div>
                    <div style={{ ...mono, fontSize: 16, marginTop: 4, color: verified ? rhymeColor(fam) : PP.secondary }}>{verified ? 'Audio verified' : 'Provisional · transcript only'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </BoardShell>
  );
}

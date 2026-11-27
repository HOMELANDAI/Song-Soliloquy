import { PP, getFormat } from '../../../lib/poetic-piction/registry';
import { entendreLevel } from '../../../lib/poetic-piction/validatePoeticPictionStudy';
import { BoardEmpty, BoardShell, Chip, mono, PictureLead } from '../board/BoardShell';
import { LyricSpine } from '../LyricSpine';
import { boardData, lyricSize, type BoardProps } from '../board/boardModel';

const READING = ['Surface reading', 'Second reading', 'Third reading'];

export function MeaningLayersView({ study, source, frame, focusId, onFocus }: BoardProps) {
  if (!frame.lyric) return <PictureLead study={study} question={getFormat(study.formatId)!.editorial_question} />;
  const d = boardData(study, source, frame.layers);
  const show = frame.layers.includes('entendres');
  const ents = show ? d.entendres : [];
  const landscape = study.canvasId === 'landscape';

  return (
    <BoardShell study={study}>
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: landscape ? '1fr 1fr' : '1fr', gap: landscape ? 96 : 64, alignContent: 'center', paddingBlock: 48 }}>
        <div style={{ alignSelf: 'center' }}>
          <LyricSpine lines={study.exactExcerpt} lineIndexes={study.sourceLines.map((r) => r.lineIndex)} marks={d.marks} fontSize={lyricSize(study.exactExcerpt.length, study.canvasId)} focusId={focusId} onMarkClick={onFocus ? (id) => onFocus(focusId === id ? null : id) : undefined} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
          {show && ents.length === 0 && d.candidates.length === 0 && <BoardEmpty>No entendre detections stored for this excerpt.</BoardEmpty>}
          {ents.map((e) => {
            const lvl = entendreLevel(e.type);
            const meanings = e.meanings.slice(0, lvl ?? 3);
            return (
              <div key={e.key} style={{ opacity: focusId && focusId !== e.key ? 0.4 : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
                  <Chip color={PP.entendre} solid>{lvl ? `E${lvl}` : 'E?'}</Chip>
                  <span style={{ fontSize: 30, color: PP.entendre }}>“{e.phrase}”</span>
                </div>
                <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 22, borderLeft: `3px solid ${PP.entendre}66`, paddingLeft: 28 }}>
                  {meanings.map((m, i) => (
                    <li key={i}>
                      <div style={{ ...mono, fontSize: 18, color: PP.entendre }}>{String(i + 1).padStart(2, '0')} · {READING[i] ?? `Reading ${i + 1}`}</div>
                      <p style={{ margin: '8px 0 0', fontSize: 30, lineHeight: 1.4, color: PP.lyric }}>{m.meaning}</p>
                      {i > 0 && m.evidence && <p style={{ margin: '6px 0 0', fontSize: 22, lineHeight: 1.4, color: PP.secondary }}>Evidence — {m.evidence}</p>}
                    </li>
                  ))}
                </ol>
                <div style={{ ...mono, fontSize: 18, color: PP.secondary, marginTop: 20 }}>Confidence: {e.confidence}</div>
              </div>
            );
          })}
          {show && d.candidates.map((c) => {
            const lvl = c.type === 'triple_entendre' ? 3 : 2;
            const approved = c.state === 'accepted';
            return (
              <div key={c.id} data-candidate={c.state} style={{ opacity: focusId && focusId !== c.id ? 0.4 : 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14, flexWrap: 'wrap' }}>
                  <Chip color={PP.entendre} solid={approved}>{`E${lvl}`}{approved ? '' : '?'}</Chip>
                  <span style={{ fontSize: 30, color: PP.entendre }}>“{c.phrase}”</span>
                </div>
                <div style={{ ...mono, fontSize: 17, color: approved ? PP.secondary : PP.figurative, marginBottom: 20 }}>
                  {approved ? 'Creator reading · reviewed · not in stored analysis' : `${c.state} · creator proposal · not approved`}
                </div>
                <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 22, borderLeft: `3px ${approved ? 'solid' : 'dashed'} ${PP.entendre}66`, paddingLeft: 28 }}>
                  {c.meanings.map((m, i) => (
                    <li key={i}>
                      <div style={{ ...mono, fontSize: 18, color: PP.entendre }}>{String(i + 1).padStart(2, '0')} · {READING[i] ?? `Reading ${i + 1}`}</div>
                      <p style={{ margin: '8px 0 0', fontSize: 30, lineHeight: 1.4, color: m.meaning ? PP.lyric : PP.secondary }}>{m.meaning || '— reading not entered —'}</p>
                      {m.evidence && <p style={{ margin: '6px 0 0', fontSize: 22, lineHeight: 1.4, color: PP.secondary }}>Evidence — {m.evidence}</p>}
                    </li>
                  ))}
                </ol>
                <div style={{ ...mono, fontSize: 18, color: PP.secondary, marginTop: 20 }}>Confidence: {c.confidence}</div>
              </div>
            );
          })}
        </div>
      </div>
    </BoardShell>
  );
}

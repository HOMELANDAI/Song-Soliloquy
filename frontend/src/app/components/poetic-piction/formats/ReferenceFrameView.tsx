import { PP, getFormat } from '../../../lib/poetic-piction/registry';
import { BoardEmpty, BoardShell, Chip, ImageSlot, mono, PictureLead } from '../board/BoardShell';
import { LyricSpine } from '../LyricSpine';
import { boardData, lyricSize, type BoardProps } from '../board/boardModel';

export function ReferenceFrameView({ study, source, frame, focusId, onFocus }: BoardProps) {
  if (!frame.lyric) return <PictureLead study={study} question={getFormat(study.formatId)!.editorial_question} />;
  const d = boardData(study, source, frame.layers);
  const show = frame.layers.includes('references');
  const img = frame.layers.includes('images') ? study.imageModules.find((m) => m.state !== 'rejected') : undefined;
  const landscape = study.canvasId === 'landscape';

  return (
    <BoardShell study={study}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 56, paddingBlock: 40 }}>
        <div style={{ display: 'grid', gridTemplateColumns: img && landscape ? '1.3fr 1fr' : '1fr', gap: 56, alignItems: 'center' }}>
          <LyricSpine lines={study.exactExcerpt} lineIndexes={study.sourceLines.map((r) => r.lineIndex)} marks={d.marks} fontSize={lyricSize(study.exactExcerpt.length, study.canvasId)} focusId={focusId} onMarkClick={onFocus ? (id) => onFocus(focusId === id ? null : id) : undefined} />
          {img && <ImageSlot url={img.imageUrl} label={img.label} prompt={img.imagePrompt} style={{ height: landscape ? 380 : 420 }} />}
        </div>
        {show && study.references.length === 0 && <BoardEmpty>No verified reference context attached yet.</BoardEmpty>}
        {show && study.references.slice(0, 2).map((r) => (
          <div key={r.id} style={{ opacity: focusId && focusId !== r.id ? 0.4 : 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
              <Chip color={PP.connection}>REF</Chip>
              <span style={{ fontSize: 32, color: PP.lyric }}>{r.label}</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: landscape ? '1fr 1fr' : '1fr', gap: 28 }}>
              <section style={{ border: `2px solid ${PP.connection}${r.verified ? '' : '55'}`, borderStyle: r.verified ? 'solid' : 'dashed', borderRadius: 12, padding: 26 }}>
                <div style={{ ...mono, fontSize: 18, color: PP.connection }}>Factual context · {r.verified ? 'Verified' : 'Unverified'}</div>
                <p style={{ margin: '10px 0 0', fontSize: 26, lineHeight: 1.45, color: r.verified ? PP.lyric : PP.secondary }}>{r.context || '—'}</p>
                {r.verified && r.sourceNote && <p style={{ ...mono, letterSpacing: '0.04em', textTransform: 'none', margin: '12px 0 0', fontSize: 18, color: PP.secondary }}>Source: {r.sourceNote}</p>}
              </section>
              <section style={{ borderLeft: `3px solid ${PP.figurative}`, padding: '4px 0 4px 26px' }}>
                <div style={{ ...mono, fontSize: 18, color: PP.figurative }}>Interpretive connection</div>
                <p style={{ margin: '10px 0 0', fontSize: 26, lineHeight: 1.45, color: PP.lyric }}>{r.interpretation || '—'}</p>
              </section>
            </div>
          </div>
        ))}
      </div>
    </BoardShell>
  );
}

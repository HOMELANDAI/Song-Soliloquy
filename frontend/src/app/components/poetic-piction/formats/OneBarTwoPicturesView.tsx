import { useRef } from 'react';
import { PP } from '../../../lib/poetic-piction/registry';
import { BoardEmpty, BoardShell, ImageSlot, mono } from '../board/BoardShell';
import { Stems } from '../board/Stems';
import { LyricSpine } from '../LyricSpine';
import { boardData, lyricSize, type BoardProps } from '../board/boardModel';

// One exact lyric anchor; Picture A + Picture B. Two images never imply two
// meanings — this view never reads, creates, or badges an entendre from images.
export function OneBarTwoPicturesView({ study, source, frame, focusId, onFocus }: BoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const pics = study.imageModules.filter((m) => m.state !== 'rejected').slice(0, 2);
  const d = boardData(study, source, frame.lyric ? frame.layers.filter((l) => l !== 'entendres' || study.selectedEntendreKeys.length > 0) : []);
  const landscape = study.canvasId === 'landscape';
  const line = study.exactExcerpt[0] ?? '';

  return (
    <BoardShell study={study} showCredit={frame.lyric}>
      <div ref={root} style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', gap: 64, paddingBlock: 48 }}>
        {frame.lyric && (
          <div style={{ paddingLeft: landscape ? 0 : 40 }}>
            <LyricSpine lines={[line]} lineIndexes={[study.sourceLines[0]?.lineIndex ?? -1]} marks={d.marks} fontSize={lyricSize(1, study.canvasId)} focusId={focusId} onMarkClick={onFocus ? (id) => onFocus(focusId === id ? null : id) : undefined} />
          </div>
        )}
        {pics.length === 0 ? <BoardEmpty>No image modules attached yet.</BoardEmpty> : (
          <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: landscape || study.canvasId === 'portrait' ? '1fr 1fr' : '1fr', gap: 36, paddingLeft: landscape ? 0 : 40 }}>
            {pics.map((m, i) => (
              <figure key={m.id} data-callout={m.id} style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 18, minHeight: 0, opacity: focusId && focusId !== m.id ? 0.4 : 1 }}>
                <div style={{ ...mono, fontSize: 22, color: PP.lyric }}>Picture {String.fromCharCode(65 + i)}{m.state !== 'accepted' ? <span style={{ color: PP.secondary }}> · {m.state}</span> : null}</div>
                <ImageSlot url={m.imageUrl} label={m.label} prompt={m.imagePrompt} style={{ flex: 1, minHeight: 160 }} />
                <figcaption style={{ fontSize: 26, lineHeight: 1.4, color: PP.secondary }}>{m.interpretation}</figcaption>
              </figure>
            ))}
          </div>
        )}
        <p style={{ ...mono, letterSpacing: '0.08em', fontSize: 16, color: PP.secondary, margin: 0 }}>Same words, two pictures — not a claim of double meaning.</p>
        {frame.lyric && <Stems rootRef={root} route="below" pairs={pics.map((m) => ({ from: m.id, to: m.id }))} deps={[study.canvasId, focusId]} />}
      </div>
    </BoardShell>
  );
}

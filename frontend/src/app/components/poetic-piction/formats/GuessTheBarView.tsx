import { PP, getFormat } from '../../../lib/poetic-piction/registry';
import { sourceCredit } from '../../../lib/poetic-piction/naming';
import { BoardEmpty, BoardShell, ImageSlot, mono } from '../board/BoardShell';
import { LyricSpine } from '../LyricSpine';
import { boardData, lyricSize, type BoardProps } from '../board/boardModel';

export function GuessTheBarView({ study, source, frame }: BoardProps) {
  const img = study.imageModules.find((m) => m.state !== 'rejected');
  const format = getFormat(study.formatId)!;

  // Opening state: visual clue + identity + question. The answer lyric and
  // credit are NOT rendered into the DOM at all.
  if (!frame.revealed) {
    return (
      <BoardShell study={study} showCredit={false}>
        <div data-guess-state="opening" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 44, paddingBlock: 48 }}>
          {img ? <ImageSlot url={img.imageUrl} label="Visual clue" prompt={img.imagePrompt ? 'Visual clue' : undefined} style={{ flex: 1 }} /> : <BoardEmpty>No image modules attached yet.</BoardEmpty>}
          <div>
            <div style={{ ...mono, fontSize: 22, color: PP.figurative }}>{format.name}</div>
            <p style={{ margin: '14px 0 0', fontFamily: 'var(--font-display)', fontSize: 64, lineHeight: 1.1, color: PP.lyric }}>{format.editorial_question}</p>
            <p style={{ ...mono, fontSize: 20, color: PP.secondary, margin: '18px 0 0' }}>Answer on the next card</p>
          </div>
        </div>
      </BoardShell>
    );
  }

  const d = boardData(study, source, frame.layers);
  const explain = d.figurative[0]?.meaning || img?.interpretation || study.synthesis || '';
  return (
    <BoardShell study={study}>
      <div data-guess-state="reveal" style={{ flex: 1, display: 'grid', gridTemplateRows: img ? 'minmax(0,0.9fr) auto auto' : 'auto auto', gap: 48, alignContent: 'center', paddingBlock: 48 }}>
        {img && <ImageSlot url={img.imageUrl} label={img.label} prompt={img.imagePrompt} style={{ height: '100%', minHeight: 200 }} />}
        <LyricSpine lines={study.exactExcerpt} lineIndexes={study.sourceLines.map((r) => r.lineIndex)} marks={d.marks} fontSize={lyricSize(study.exactExcerpt.length, study.canvasId)} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ ...mono, fontSize: 26, color: PP.figurative }}>{sourceCredit(study.artist, study.song)}</div>
          {explain && <p style={{ margin: 0, fontSize: 28, lineHeight: 1.45, color: PP.secondary }}>{explain}</p>}
        </div>
      </div>
    </BoardShell>
  );
}

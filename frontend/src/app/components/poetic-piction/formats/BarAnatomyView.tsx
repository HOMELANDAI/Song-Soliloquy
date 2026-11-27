import { useRef } from 'react';
import { PP } from '../../../lib/poetic-piction/registry';
import { BoardEmpty, BoardShell, Chip, ImageSlot, mono, PictureLead } from '../board/BoardShell';
import { Stems } from '../board/Stems';
import { LyricSpine } from '../LyricSpine';
import { barAnatomyCallouts, boardData, CALLOUTS_PER_PANEL, lyricSize, type BoardProps } from '../board/boardModel';
import { getFormat } from '../../../lib/poetic-piction/registry';

export function BarAnatomyView({ study, source, support, frame, page, focusId, onFocus }: BoardProps) {
  const root = useRef<HTMLDivElement>(null);
  if (!frame.lyric) return <PictureLead study={study} question={getFormat(study.formatId)!.editorial_question} />;
  const d = boardData(study, source, frame.layers);
  const all = barAnatomyCallouts(study, source, frame.layers);
  const callouts = all.slice(page * CALLOUTS_PER_PANEL, page * CALLOUTS_PER_PANEL + CALLOUTS_PER_PANEL);
  const landscape = study.canvasId === 'landscape';
  const showRefs = frame.layers.includes('references') && (study.references.length > 0 || support.referenceStrings.length > 0);

  return (
    <BoardShell study={study} rightMeta={all.length > CALLOUTS_PER_PANEL ? <span>Panel {page + 1}/{Math.ceil(all.length / CALLOUTS_PER_PANEL)}</span> : undefined}>
      <div ref={root} style={{ position: 'relative', flex: 1, display: 'grid', gridTemplateColumns: landscape ? 'minmax(0,1.15fr) minmax(0,1fr)' : '1fr', gridTemplateRows: landscape ? '1fr' : 'auto 1fr', gap: landscape ? 120 : 72, paddingBlock: 56, alignContent: 'start' }}>
        <div style={{ alignSelf: landscape ? 'center' : 'start', paddingLeft: landscape ? 0 : 40 }}>
          <LyricSpine lines={study.exactExcerpt} lineIndexes={study.sourceLines.map((r) => r.lineIndex)} marks={d.marks} fontSize={lyricSize(study.exactExcerpt.length, study.canvasId)} focusId={focusId} onMarkClick={onFocus ? (id) => onFocus(focusId === id ? null : id) : undefined} />
          {frame.layers.includes('entendres') && d.entendres.length > 0 && (
            <div style={{ display: 'flex', gap: 12, marginTop: 28, flexWrap: 'wrap' }}>
              {d.entendres.map((e) => (
                <Chip key={e.key} color={PP.entendre}>{e.type.toLowerCase().includes('triple') ? 'E3' : 'E2'} · {e.phrase} · {e.confidence} confidence</Chip>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: landscape ? '1fr' : `repeat(${Math.max(1, Math.min(3, callouts.length))}, minmax(0,1fr))`, gap: 28, alignContent: 'start', paddingLeft: landscape ? 0 : 40 }}>
          {callouts.length === 0 && frame.layers.length > 0 && (
            <BoardEmpty>No figurative-language detections stored for this excerpt.</BoardEmpty>
          )}
          {callouts.map((c) => (
            <div key={c.id} data-callout={c.id} style={{ borderTop: `2px solid ${c.kind === 'figurative' ? PP.figurative : PP.lyric}`, paddingTop: 20, opacity: focusId && focusId !== c.id ? 0.4 : 1, transition: 'opacity 200ms' }}>
              {c.kind === 'figurative' ? (
                <>
                  <div style={{ ...mono, fontSize: 20, color: PP.figurative }}>{(d.marks.find((m) => m.id === c.id)?.label) ?? 'Device'} · “{c.f.phrase}”</div>
                  <p style={{ margin: '12px 0 0', fontSize: 28, lineHeight: 1.4, color: PP.secondary }}>{c.f.meaning}</p>
                </>
              ) : (
                <>
                  <ImageSlot url={c.m.imageUrl} label={c.m.label} prompt={c.m.imagePrompt} style={{ height: landscape ? 200 : 240 }} />
                  <div style={{ ...mono, fontSize: 18, color: PP.lyric, marginTop: 14 }}>Image · “{c.m.anchorPhrase}”{c.m.state !== 'accepted' ? ` · ${c.m.state}` : ''}</div>
                  <p style={{ margin: '8px 0 0', fontSize: 24, lineHeight: 1.4, color: PP.secondary }}>{c.m.interpretation}</p>
                </>
              )}
            </div>
          ))}
        </div>
        <Stems rootRef={root} route={landscape ? 'right' : 'below'} pairs={callouts.map((c) => ({ from: c.id, to: c.id, color: c.kind === 'figurative' ? PP.figurative : PP.lyric }))} deps={[study.canvasId, page, focusId]} />
      </div>

      {showRefs && (
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 28, ...mono, fontSize: 18, color: PP.connection }}>
          <span style={{ color: PP.secondary }}>REF</span>
          {(study.references.length ? study.references.map((r) => r.label) : support.referenceStrings.map((r) => r.reference)).slice(0, 4).map((l, i) => <span key={i}>{l}</span>)}
        </div>
      )}
      {study.synthesis?.trim() && (
        <p style={{ margin: '0 0 36px', fontSize: 30, lineHeight: 1.45, color: PP.lyric, maxWidth: 1400 }}>
          <span style={{ ...mono, fontSize: 18, color: PP.figurative, marginRight: 16 }}>Synthesis</span>{study.synthesis}
        </p>
      )}
    </BoardShell>
  );
}

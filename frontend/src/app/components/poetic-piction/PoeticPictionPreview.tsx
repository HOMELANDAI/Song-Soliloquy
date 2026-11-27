import { useState, type ComponentType } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Film } from 'lucide-react';
import { cn } from '../ui/utils';
import type { ExcerptSupport, PoeticPictionSource } from '../../lib/poetic-piction/buildPoeticPictionSource';
import type { PoeticPictionFormatId, PoeticPictionStudy } from '../../lib/poetic-piction/types';
import { buildFrames, formatPageCount, type BoardProps, type Frame } from './board/boardModel';
import { ScaledCanvas } from './board/ScaledCanvas';
import { BarAnatomyView } from './formats/BarAnatomyView';
import { RhymeMapView } from './formats/RhymeMapView';
import { MeaningLayersView } from './formats/MeaningLayersView';
import { BarConnectionsView } from './formats/BarConnectionsView';
import { ReferenceFrameView } from './formats/ReferenceFrameView';
import { VerseAtlasView } from './formats/VerseAtlasView';
import { GuessTheBarView } from './formats/GuessTheBarView';
import { OneBarTwoPicturesView } from './formats/OneBarTwoPicturesView';

export const RENDERERS: Record<PoeticPictionFormatId, ComponentType<BoardProps>> = {
  'bar-anatomy': BarAnatomyView,
  'rhyme-map': RhymeMapView,
  'meaning-layers': MeaningLayersView,
  'bar-connections': BarConnectionsView,
  'reference-frame': ReferenceFrameView,
  'verse-atlas': VerseAtlasView,
  'guess-the-bar': GuessTheBarView,
  'one-bar-two-pictures': OneBarTwoPicturesView,
};

type Slide = { frame: Frame; page: number; label: string };

function Pager({ index, total, onChange, label }: { index: number; total: number; onChange: (i: number) => void; label?: string }) {
  if (total <= 1) return null;
  return (
    <div className="flex items-center justify-center gap-3 font-mono-meta text-[11px] uppercase tracking-wider text-smoke">
      <button type="button" aria-label="Previous" disabled={index === 0} onClick={() => onChange(index - 1)} className="rounded-md border border-white/10 p-1.5 hover:border-gold/40 hover:text-gold disabled:opacity-30">
        <ChevronLeft className="size-4" />
      </button>
      <span className="min-w-[9rem] text-center">{index + 1} / {total}{label ? ` · ${label}` : ''}</span>
      <button type="button" aria-label="Next" disabled={index >= total - 1} onClick={() => onChange(index + 1)} className="rounded-md border border-white/10 p-1.5 hover:border-gold/40 hover:text-gold disabled:opacity-30">
        <ChevronRight className="size-4" />
      </button>
      <div className="flex gap-1">
        {Array.from({ length: total }).map((_, i) => (
          <button key={i} type="button" aria-label={`Go to ${i + 1}`} onClick={() => onChange(i)} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-gold' : 'w-1.5 bg-white/20')} />
        ))}
      </div>
    </div>
  );
}

export function PoeticPictionPreview({
  study,
  source,
  support,
  focusId,
  onFocus,
}: {
  study: PoeticPictionStudy;
  source: PoeticPictionSource;
  support: ExcerptSupport;
  focusId: string | null;
  onFocus: (id: string | null) => void;
}) {
  const Renderer = RENDERERS[study.formatId];
  const frames = buildFrames(study);
  const final = frames[frames.length - 1];
  const pages = formatPageCount(study, source);
  const [page, setPage] = useState(0);
  const [slide, setSlide] = useState(0);
  const [guessRevealed, setGuessRevealed] = useState(false);
  const p = Math.min(page, pages - 1);
  const isGuess = study.formatId === 'guess-the-bar';

  const base = { study, source, support, focusId: null, interactive: false } as const;

  if (study.treatmentId === 'carousel') {
    const slides: Slide[] = [
      ...frames.slice(0, -1).map((f) => ({ frame: f, page: 0, label: f.label })),
      ...Array.from({ length: pages }).map((_, i) => ({ frame: final, page: i, label: pages > 1 ? `${final.label} ${i + 1}` : final.label })),
    ];
    const s = slides[Math.min(slide, slides.length - 1)];
    return (
      <div className="space-y-4">
        <ScaledCanvas canvasId={study.canvasId} maxHeight={720}>
          <Renderer {...base} frame={s.frame} page={s.page} />
        </ScaledCanvas>
        <Pager index={Math.min(slide, slides.length - 1)} total={slides.length} onChange={setSlide} label={s.label} />
      </div>
    );
  }

  if (study.treatmentId === 'motion') {
    let t = 0;
    const plan = frames.map((f) => { const start = t; t += f.hold; return { f, start, end: t }; });
    return (
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-lg border border-gold/25 bg-gold/[0.06] p-4 text-sm text-parchment">
          <Film className="mt-0.5 size-4 shrink-0 text-gold" />
          <p><span className="font-mono-meta text-[11px] uppercase tracking-wider text-gold">Storyboard only.</span> This is the reveal plan and timing order for the After Effects workflow — no motion render has been produced.</p>
        </div>
        <ol className="grid gap-4 sm:grid-cols-2">
          {plan.map(({ f, start, end }, i) => (
            <li key={f.id} className="rounded-lg border border-white/10 bg-black/20 p-3">
              <ScaledCanvas canvasId={study.canvasId} maxHeight={300}>
                <Renderer {...base} frame={f} page={0} />
              </ScaledCanvas>
              <div className="mt-3 flex items-baseline justify-between font-mono-meta text-[11px] uppercase tracking-wider">
                <span className="text-offwhite">{String(i + 1).padStart(2, '0')} · {f.label}</span>
                <span className="text-smoke">{start.toFixed(1)}s → {end.toFixed(1)}s</span>
              </div>
              <p className="mt-1 text-xs text-smoke">Layers in: {f.layers.length ? f.layers.join(', ') : 'none'}{f.lyric ? '' : ' · lyric held'}</p>
            </li>
          ))}
        </ol>
        <p className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke">Total runtime ≈ {t.toFixed(1)}s</p>
      </div>
    );
  }

  // Static board + Interactive share the final composition.
  const interactive = study.treatmentId === 'interactive';
  const frame: Frame = isGuess ? (guessRevealed ? final : frames[0]) : final;
  return (
    <div className="space-y-4">
      <ScaledCanvas canvasId={study.canvasId} maxHeight={760}>
        <Renderer study={study} source={source} support={support} frame={frame} page={p} interactive={interactive} focusId={interactive ? focusId : null} onFocus={interactive ? onFocus : undefined} />
      </ScaledCanvas>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Pager index={p} total={pages} onChange={setPage} label="Panel" />
        {isGuess && (
          <button type="button" onClick={() => setGuessRevealed((v) => !v)} className="flex items-center gap-2 rounded-md border border-gold/40 px-3 py-1.5 font-mono-meta text-[11px] uppercase tracking-wider text-gold hover:bg-gold/10">
            {guessRevealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            {guessRevealed ? 'Back to opening' : 'Reveal answer'}
          </button>
        )}
        {interactive && <span className="font-mono-meta text-[11px] uppercase tracking-wider text-smoke">Interactive · click a marked phrase to focus it</span>}
      </div>
    </div>
  );
}

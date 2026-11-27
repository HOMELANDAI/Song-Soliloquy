import { cn } from '../ui/utils';
import { CANVASES } from '../../lib/poetic-piction/registry';
import type { PoeticPictionCanvasId } from '../../lib/poetic-piction/types';

export function CanvasSelector({ value, onChange }: { value: PoeticPictionCanvasId; onChange: (id: PoeticPictionCanvasId) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Canvas">
      {CANVASES.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={value === c.id} onClick={() => onChange(c.id)} className={cn('flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 transition-colors', value === c.id ? 'border-gold/60 bg-gold/[0.08] text-gold' : 'border-white/[0.08] text-smoke hover:border-white/20')}>
          <span className="flex h-9 items-center"><span className="block rounded-[2px] border border-current" style={{ aspectRatio: `${c.width} / ${c.height}`, height: c.height >= c.width ? 34 : undefined, width: c.width > c.height ? 44 : undefined }} /></span>
          <span className="font-mono-meta text-[10px] uppercase tracking-wider">{c.label} · {c.ratio}</span>
          <span className="font-mono-meta text-[9px] text-smoke/70">{c.width} × {c.height}</span>
        </button>
      ))}
    </div>
  );
}

import { useState } from 'react';
import { cn } from '../ui/utils';
import { FORMATS, PP, scopeLabel } from '../../lib/poetic-piction/registry';
import type { PoeticPictionFormatId } from '../../lib/poetic-piction/types';

type Filter = 'all' | 'analysis' | 'participation';

export function FormatSelector({ value, onChange }: { value: PoeticPictionFormatId; onChange: (id: PoeticPictionFormatId) => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const list = FORMATS.filter((f) => filter === 'all' || f.family === filter);
  const active = FORMATS.find((f) => f.id === value)!;

  return (
    <div>
      <div className="mb-3 flex gap-3 font-mono-meta text-[10px] uppercase tracking-wider">
        {(['all', 'analysis', 'participation'] as Filter[]).map((f) => (
          <button key={f} type="button" onClick={() => setFilter(f)} className={cn('border-b pb-0.5 transition-colors', filter === f ? 'border-gold text-gold' : 'border-transparent text-smoke hover:text-parchment')}>{f}</button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Format" className="grid grid-cols-2 gap-2">
        {list.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={f.id === value}
            onClick={() => onChange(f.id)}
            className={cn('group rounded-lg border p-2.5 text-left transition-all', f.id === value ? 'border-gold/60 bg-gold/[0.08]' : 'border-white/[0.08] bg-black/20 hover:border-white/20')}
          >
            <div className="flex items-center justify-between">
              <span className={cn('font-mono-meta text-[10px] tracking-[0.15em]', f.id === value ? 'text-gold' : 'text-smoke')}>{f.code}</span>
              {f.id === value && <span className="size-1.5 rounded-full bg-gold" />}
            </div>
            <div className="mt-1 font-display text-[15px] leading-tight text-offwhite">{f.name}</div>
            <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-smoke">{f.tagline}</div>
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-lg border-l-2 border-gold/60 bg-black/20 py-2.5 pl-3 pr-2">
        <p className="font-display text-sm italic text-parchment">{active.editorial_question}</p>
        <ul className="mt-2 space-y-1">
          {active.guardrails.map((g) => (
            <li key={g} className="flex gap-2 text-[11px] leading-snug text-smoke"><span style={{ color: PP.figurative }}>⟡</span>{g}</li>
          ))}
        </ul>
        <p className="mt-2 font-mono-meta text-[10px] uppercase tracking-wider text-smoke/80">Scopes · {active.allowed_scopes.map(scopeLabel).join(' / ')}</p>
      </div>
    </div>
  );
}

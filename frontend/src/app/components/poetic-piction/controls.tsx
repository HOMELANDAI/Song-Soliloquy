// Small shared editor primitives (app tokens: gold / offwhite / smoke / parchment).
import type { ReactNode } from 'react';
import { cn } from '../ui/utils';

export function Panel({ title, kicker, children, right, className }: { title: string; kicker?: string; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-xl border border-white/[0.08] bg-card/40 p-4', className)}>
      <header className="mb-3 flex items-baseline justify-between gap-3">
        <div>
          {kicker && <div className="font-mono-meta text-[10px] uppercase tracking-[0.2em] text-gold/80">{kicker}</div>}
          <h3 className="font-display text-lg text-offwhite">{title}</h3>
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

export function Seg<T extends string>({ value, options, onChange, disabled }: { value: T; options: Array<{ id: T; label: string; hint?: string }>; onChange: (v: T) => void; disabled?: (id: T) => boolean }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-lg border border-white/10 bg-black/20 p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          title={o.hint}
          disabled={disabled?.(o.id)}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            'flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 font-mono-meta text-[11px] uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-30',
            value === o.id ? 'bg-gold/15 text-gold ring-1 ring-gold/40' : 'text-smoke hover:text-parchment'
          )}
        >
          {o.label}
          {o.hint && <span className="ml-1 normal-case tracking-normal text-smoke/70">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono-meta text-[10px] uppercase tracking-wider text-smoke">{label}</span>
      {children}
    </label>
  );
}

export const inputCls = 'w-full rounded-md border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm text-offwhite placeholder:text-smoke/50 focus:border-gold/50 focus:outline-none';

export function GhostButton({ children, onClick, className, disabled, title }: { children: ReactNode; onClick?: () => void; className?: string; disabled?: boolean; title?: string }) {
  return (
    <button type="button" title={title} disabled={disabled} onClick={onClick} className={cn('inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.03] px-3 py-1.5 font-mono-meta text-[11px] uppercase tracking-wider text-smoke transition-colors hover:border-gold/40 hover:text-parchment disabled:opacity-40', className)}>
      {children}
    </button>
  );
}

export function EmptyLine({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-dashed border-white/10 px-3 py-2.5 font-mono-meta text-[11px] text-smoke">{children}</p>;
}

export const STATES = ['candidate', 'accepted', 'rejected', 'unresolved'] as const;

export function StateSelect({ value, onChange }: { value: string; onChange: (v: (typeof STATES)[number]) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as (typeof STATES)[number])} className={cn(inputCls, 'font-mono-meta text-[11px] uppercase')}>
      {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
    </select>
  );
}

import { cn } from '../ui/utils';
import { CONTROL_GROUPS, getFormat, layerLabel, PP } from '../../lib/poetic-piction/registry';
import { layerHasContent } from '../../lib/poetic-piction/validatePoeticPictionStudy';
import type { PoeticPictionLayerId, PoeticPictionStudy } from '../../lib/poetic-piction/types';

const MARKER: Record<PoeticPictionLayerId, { color: string; glyph: string }> = {
  sound: { color: PP.rhyme.A, glyph: 'A·B·C' },
  'figurative-language': { color: PP.figurative, glyph: 'FIG' },
  entendres: { color: PP.entendre, glyph: 'E2/E3' },
  connections: { color: PP.connection, glyph: '⟦ ⟧' },
  references: { color: PP.connection, glyph: 'REF' },
  images: { color: PP.lyric, glyph: '•—•' },
};

/** Layers the creator can author directly (vs. canonical-only detections). */
const AUTHORABLE: PoeticPictionLayerId[] = ['sound', 'connections', 'references', 'images'];

export function LayerControls({
  study,
  onToggle,
  onToggleUnavailable,
}: {
  study: PoeticPictionStudy;
  onToggle: (layer: PoeticPictionLayerId) => void;
  onToggleUnavailable: (layer: PoeticPictionLayerId) => void;
}) {
  const format = getFormat(study.formatId)!;
  return (
    <div className="space-y-4">
      {(Object.keys(CONTROL_GROUPS) as Array<keyof typeof CONTROL_GROUPS>).map((group) => (
        <div key={group}>
          <div className="mb-1.5 font-mono-meta text-[10px] uppercase tracking-[0.2em] text-smoke">{group}</div>
          <ul className="space-y-1">
            {CONTROL_GROUPS[group].map((layer) => {
              const on = !!study.layerVisibility?.[layer];
              const has = layerHasContent(study, layer);
              const primary = format.primary_layers.includes(layer);
              const unavailable = (study.unavailableLayers ?? []).includes(layer);
              const locked = !has && !AUTHORABLE.includes(layer);
              const m = MARKER[layer];
              return (
                <li key={layer} className="rounded-md border border-white/[0.06] bg-black/20 px-2.5 py-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-12 shrink-0 font-mono-meta text-[9px] font-semibold" style={{ color: m.color }}>{m.glyph}</span>
                    <span className="flex-1 text-[13px] text-offwhite">
                      {layerLabel(layer)}
                      {primary && <span className="ml-1.5 font-mono-meta text-[9px] uppercase text-gold">primary</span>}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={`${layerLabel(layer)} layer`}
                      disabled={locked && !on}
                      onClick={() => onToggle(layer)}
                      className={cn('relative h-5 w-9 rounded-full border transition-colors disabled:opacity-30', on ? 'border-gold/60 bg-gold/30' : 'border-white/15 bg-white/[0.04]')}
                    >
                      <span className={cn('absolute top-0.5 size-3.5 rounded-full transition-all', on ? 'left-[18px] bg-gold' : 'left-0.5 bg-smoke')} />
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between pl-[58px] font-mono-meta text-[10px]">
                    <span className={has ? 'text-emerald-400/90' : 'text-smoke/70'}>
                      {has ? 'Supported content' : locked ? 'No stored detections' : on ? 'Authoring' : 'Empty'}
                      {on ? '' : ' · hidden'}
                    </span>
                    {primary && !has && (
                      <button type="button" onClick={() => onToggleUnavailable(layer)} className={cn('uppercase tracking-wider', unavailable ? 'text-gold' : 'text-smoke hover:text-parchment')}>
                        {unavailable ? '✓ marked unavailable' : 'mark unavailable'}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

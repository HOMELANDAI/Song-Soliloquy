import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { assetFilename, publicSeriesTitle, sourceCredit } from '../../lib/poetic-piction/naming';
import { brandDisplay } from '../../lib/poetic-piction/branding';
import { draftStatus } from './board/BoardShell';
import type { ValidationResult } from '../../lib/poetic-piction/validatePoeticPictionStudy';
import type { PoeticPictionStudy } from '../../lib/poetic-piction/types';
import { Field, inputCls, STATES } from './controls';
import { cn } from '../ui/utils';

export function StudyStatusPanel({ study, validation, onPatch }: { study: PoeticPictionStudy; validation: ValidationResult; onPatch: (p: Partial<PoeticPictionStudy>) => void }) {
  return (
    <div className="space-y-3">
      <div className="rounded-md bg-black/25 px-3 py-2 font-mono-meta text-[11px] leading-relaxed">
        <div className="text-gold">{study.episodeId} · {brandDisplay(publicSeriesTitle(study.formatId))}</div>
        <div className="text-smoke">{sourceCredit(study.artist, study.song)}</div>
        <div className="mt-1 break-all text-parchment/80">{assetFilename(study)}</div>
        {draftStatus(study) && <div data-draft className="mt-1 uppercase tracking-wider text-gold">⚑ {draftStatus(study)}</div>}
      </div>
      <Field label="Episode title"><input className={inputCls} value={study.episodeTitle} onChange={(e) => onPatch({ episodeTitle: e.target.value })} placeholder="Working title (no answer lyric for Guess the Bar)" /></Field>
      <Field label="Synthesis — one sentence, outside the quotation"><textarea rows={2} className={inputCls} value={study.synthesis ?? ''} onChange={(e) => onPatch({ synthesis: e.target.value })} /></Field>

      <Field label="Study state">
        <div className="grid grid-cols-4 gap-1">
          {STATES.map((s) => {
            const blocked = s === 'accepted' && !validation.canAccept;
            return (
              <button key={s} type="button" disabled={blocked} title={blocked ? 'Resolve validation errors to accept' : undefined} onClick={() => onPatch({ state: s })} className={cn('rounded-md border py-1.5 font-mono-meta text-[10px] uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-30', study.state === s ? 'border-gold/60 bg-gold/10 text-gold' : 'border-white/10 text-smoke hover:text-parchment')}>{s}</button>
            );
          })}
        </div>
      </Field>

      <p className="text-[11px] leading-snug text-smoke">Accepting the study does not approve its Meaning Layers candidates — each is reviewed on its own.</p>

      <div className="space-y-1.5" aria-live="polite">
        {validation.errors.length === 0 && (
          <p className="flex items-center gap-1.5 text-[12px] text-emerald-400"><CheckCircle2 className="size-3.5" /> No blocking errors — study can be accepted.</p>
        )}
        {validation.errors.map((e, i) => (
          <p key={`e${i}`} className="flex gap-1.5 text-[12px] leading-snug text-[#f19a9a]"><XCircle className="mt-0.5 size-3.5 shrink-0" /><span><span className="font-mono-meta text-[10px] uppercase">Error</span> {e.message}</span></p>
        ))}
        {validation.warnings.map((w, i) => (
          <p key={`w${i}`} className="flex gap-1.5 text-[12px] leading-snug text-gold"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" /><span><span className="font-mono-meta text-[10px] uppercase">Warning</span> {w.message}</span></p>
        ))}
      </div>

      <Field label="Flag upstream analysis issue (not applied to the song)">
        <textarea
          rows={2}
          className={inputCls}
          value={(study.upstreamFlags ?? []).join('\n')}
          onChange={(e) => onPatch({ upstreamFlags: e.target.value.split('\n') })}
          placeholder="One issue per line — routed for separate correction."
        />
      </Field>
    </div>
  );
}

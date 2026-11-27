import { REGISTRY } from '../../lib/poetic-piction/registry';
import type { PoeticPictionSequenceId, PoeticPictionStudy, PoeticPictionTreatmentId } from '../../lib/poetic-piction/types';
import { Field, Seg } from './controls';

export function SequenceTreatmentControls({ study, onSequence, onTreatment }: { study: PoeticPictionStudy; onSequence: (s: PoeticPictionSequenceId) => void; onTreatment: (t: PoeticPictionTreatmentId) => void }) {
  return (
    <div className="space-y-3">
      <Field label="Sequence">
        <Seg value={study.sequenceId} onChange={onSequence} options={REGISTRY.sequences.map((s) => ({ id: s.id, label: s.label }))} />
      </Field>
      <p className="text-[11px] text-smoke">{REGISTRY.sequences.find((s) => s.id === study.sequenceId)?.description}</p>
      <Field label="Treatment">
        <Seg value={study.treatmentId} onChange={onTreatment} options={REGISTRY.treatments.map((t) => ({ id: t.id, label: t.label }))} />
      </Field>
      {study.treatmentId === 'motion' && <p className="text-[11px] text-smoke">Motion shows a storyboard and timing plan only — rendering is handed to the After Effects workflow.</p>}
    </div>
  );
}

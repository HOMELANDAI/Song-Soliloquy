// Image modules are interpretation artifacts — never evidence. Changing or
// rejecting one edits only the study record, never the canonical analysis.
import { Plus, Trash2, Upload } from 'lucide-react';
import type { PoeticPictionImageModule, SourceLineRef } from '../../lib/poetic-piction/types';
import { newId } from '../../lib/poetic-piction/studyFactory';
import { EmptyLine, Field, GhostButton, inputCls, StateSelect } from './controls';
import { OccurrenceLineSelect, PhrasePicker } from './PhrasePicker';

export function ImageModuleEditor({ refs, modules, onChange }: { refs: SourceLineRef[]; modules: PoeticPictionImageModule[]; onChange: (m: PoeticPictionImageModule[]) => void }) {
  const update = (id: string, patch: Partial<PoeticPictionImageModule>) => onChange(modules.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const add = () => refs[0] !== undefined && onChange([...modules, { id: newId('img'), anchorLine: refs[0].line, lineIndex: refs[0].lineIndex, anchorPhrase: '', interpretation: '', state: 'candidate' }]);

  const upload = (id: string, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => update(id, { imageUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      {modules.length === 0 && <EmptyLine>No image modules attached yet.</EmptyLine>}
      {modules.map((m, i) => (
        <div key={m.id} className="space-y-2.5 rounded-lg border border-white/[0.08] bg-black/20 p-3">
          <div className="flex items-center justify-between">
            <span className="font-mono-meta text-[10px] uppercase tracking-wider text-gold">Module {String(i + 1).padStart(2, '0')}</span>
            <button type="button" aria-label="Remove module" onClick={() => onChange(modules.filter((x) => x.id !== m.id))} className="text-smoke hover:text-blood"><Trash2 className="size-3.5" /></button>
          </div>
          {m.anchorStatus === 'needs-reanchoring' && <p data-needs-reanchoring className="text-[11px] text-gold">Needs re-anchoring — choose the exact occurrence.</p>}
          <Field label="Exact lyric line">
            <OccurrenceLineSelect refs={refs} lineIndex={m.anchorStatus ? undefined : m.lineIndex} line={m.anchorLine} onChange={(r) => update(m.id, { anchorLine: r.line, lineIndex: r.lineIndex, anchorPhrase: '', start: undefined, anchorStatus: undefined })} />
          </Field>
          <Field label="Anchor phrase"><PhrasePicker line={m.anchorLine} phrase={m.anchorPhrase} start={m.start} onChange={(p, start) => update(m.id, { anchorPhrase: p, start, ...(m.lineIndex !== undefined ? { anchorStatus: undefined } : {}) })} /></Field>
          <Field label="Interpretation"><textarea rows={2} className={inputCls} value={m.interpretation} onChange={(e) => update(m.id, { interpretation: e.target.value })} placeholder="What this picture shows — a reading, not a claim." /></Field>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label="Image URL"><input className={inputCls} value={m.imageUrl?.startsWith('data:') ? '(uploaded image)' : m.imageUrl ?? ''} onChange={(e) => update(m.id, { imageUrl: e.target.value || undefined })} placeholder="https://…" /></Field>
            <label className="mt-[18px] inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/12 px-2.5 font-mono-meta text-[10px] uppercase text-smoke hover:border-gold/40 hover:text-gold">
              <Upload className="size-3" /> File
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(m.id, e.target.files?.[0])} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Label"><input className={inputCls} value={m.label ?? ''} onChange={(e) => update(m.id, { label: e.target.value })} /></Field>
            <Field label="State"><StateSelect value={m.state} onChange={(s) => update(m.id, { state: s })} /></Field>
          </div>
          <Field label="Image prompt (optional)"><input className={inputCls} value={m.imagePrompt ?? ''} onChange={(e) => update(m.id, { imagePrompt: e.target.value })} /></Field>
        </div>
      ))}
      <GhostButton onClick={add} disabled={!refs.length}><Plus className="size-3" /> Add image module</GhostButton>
    </div>
  );
}

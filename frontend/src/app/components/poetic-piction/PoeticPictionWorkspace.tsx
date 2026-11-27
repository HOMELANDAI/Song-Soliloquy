// Poetic Piction creator workspace — a downstream visual-interpretation layer
// over the already-resolved canonical song. It reads the song; it never writes it.
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowLeft, Copy, RotateCcw, Save } from 'lucide-react';
import { canonicalLines, sourceSnapshot, toRef } from '../../lib/poetic-piction/occurrence';
import { migrateStudy, revalidateSnapshot } from '../../lib/poetic-piction/migrateStudy';
import { buildPoeticPictionSource, excerptSupport } from '../../lib/poetic-piction/buildPoeticPictionSource';
import { getFormat } from '../../lib/poetic-piction/registry';
import { nextEpisodeId } from '../../lib/poetic-piction/naming';
import { applyFormat, createStudy, defaultLayerVisibility, duplicateStudy } from '../../lib/poetic-piction/studyFactory';
import { studyStore } from '../../lib/poetic-piction/studyStore';
import { validatePoeticPictionStudy } from '../../lib/poetic-piction/validatePoeticPictionStudy';
import type { PoeticPictionLayerId, PoeticPictionScopeId, PoeticPictionStudy, SourceLineRef } from '../../lib/poetic-piction/types';
import { cn } from '../ui/utils';
import { FormatSelector } from './FormatSelector';
import { SourceExcerptSelector } from './SourceExcerptSelector';
import { LayerControls } from './LayerControls';
import { ImageModuleEditor } from './ImageModuleEditor';
import { CanvasSelector } from './CanvasSelector';
import { SequenceTreatmentControls } from './SequenceTreatmentControls';
import { PoeticPictionPreview } from './PoeticPictionPreview';
import { StudyStatusPanel } from './StudyStatusPanel';
import { ConnectionEditor, ReferenceEditor, SoundSpanEditor, ZoneEditor } from './AnnotationEditors';
import { GhostButton, Panel } from './controls';
import { CandidateEditor } from './CandidateEditor';

type AnnoTab = 'meaning' | 'sound' | 'connections' | 'references' | 'zones';

const SCOPE_MAX: Record<PoeticPictionScopeId, number> = { 'single-bar': 1, couplet: 2, passage: Infinity, verse: Infinity };

export function PoeticPictionWorkspace({ song, songHref }: { song: any; songHref: string }) {
  const source = useMemo(() => buildPoeticPictionSource(song), [song]);
  // Full positional identity per canonical line — repeated text stays distinguishable.
  const lines = useMemo(() => canonicalLines(song).map(toRef), [song]);
  const snapshot = useMemo(() => sourceSnapshot(song), [song]);
  const [revalidateMsg, setRevalidateMsg] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const studyId = params.get('study');

  const [study, setStudy] = useState<PoeticPictionStudy | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [tab, setTab] = useState<AnnoTab>('sound');
  const [previewKey, setPreviewKey] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const existing = studyId ? await studyStore.get(studyId) : null;
      if (existing && existing.songSlug === source.slug) {
        // Upgrade legacy anchors in memory; ambiguous ones are flagged, never guessed.
        if (live) { setStudy(migrateStudy(existing, song)); setDirty(false); }
        return;
      }
      const all = await studyStore.list();
      if (live) setStudy(createStudy({ episodeId: nextEpisodeId(all), songSlug: source.slug, artist: source.artist, song: source.song }));
    })();
    return () => { live = false; };
  }, [studyId, source.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const support = useMemo(() => excerptSupport(source, study?.exactExcerpt ?? []), [source, study?.exactExcerpt]);
  const validation = useMemo(() => (study ? validatePoeticPictionStudy(study, song, source) : null), [study, song, source]);

  useEffect(() => {
    const f = study && getFormat(study.formatId);
    if (!f) return;
    setTab(study.formatId === 'bar-connections' ? 'connections' : study.formatId === 'reference-frame' ? 'references' : study.formatId === 'verse-atlas' ? 'zones' : study.formatId === 'meaning-layers' ? 'meaning' : 'sound');
  }, [study?.formatId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!study || !validation) return <div className="mx-auto h-96 max-w-[1500px] animate-pulse rounded-2xl border border-white/5 bg-white/[0.02]" />;

  const patch = (p: Partial<PoeticPictionStudy>) => {
    setStudy((s) => {
      if (!s) return s;
      const next = { ...s, ...p };
      // Any edit to an accepted study that introduces an error drops it back to candidate.
      if (next.state === 'accepted' && !validatePoeticPictionStudy(next, song, source).canAccept) next.state = 'candidate';
      return next;
    });
    setDirty(true);
  };

  const selectLines = (refs: SourceLineRef[]) => {
    const sorted = [...refs].sort((a, b) => a.lineIndex - b.lineIndex).slice(0, SCOPE_MAX[study.scopeId]);
    const excerpt = sorted.map((r) => r.line);
    const sup = excerptSupport(source, excerpt);
    patch({
      sourceLines: sorted,
      exactExcerpt: excerpt,
      sourceSnapshot: snapshot,
      detectionOccurrences: {},
      // Stored detections on these lines are attached by default; the creator can detach.
      selectedFigurativeKeys: sup.figurative.map((f) => f.key),
      selectedEntendreKeys: sup.entendres.map((e) => e.key),
      selectedBarKeys: sup.bars.map((b) => b.key),
    });
  };

  const setScope = (scopeId: PoeticPictionScopeId) => {
    const refs = study.sourceLines.slice(0, SCOPE_MAX[scopeId]);
    patch({ scopeId, sourceLines: refs, exactExcerpt: refs.map((r) => r.line) });
  };

  const toggleKey = (kind: 'fig' | 'ent', key: string) => {
    const field = kind === 'fig' ? 'selectedFigurativeKeys' : 'selectedEntendreKeys';
    const cur = study[field];
    patch({ [field]: cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key] });
  };

  const toggleLayer = (layer: PoeticPictionLayerId) => patch({ layerVisibility: { ...study.layerVisibility, [layer]: !study.layerVisibility?.[layer] } });
  const toggleUnavailable = (layer: PoeticPictionLayerId) => {
    const cur = study.unavailableLayers ?? [];
    patch({ unavailableLayers: cur.includes(layer) ? cur.filter((l) => l !== layer) : [...cur, layer] });
  };

  const save = async () => {
    const clean = { ...study, upstreamFlags: (study.upstreamFlags ?? []).map((f) => f.trim()).filter(Boolean) };
    if (clean.state === 'accepted' && !validation.canAccept) clean.state = 'candidate';
    const saved = await studyStore.save(clean);
    setStudy(saved);
    setDirty(false);
    setSavedAt(new Date(saved.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    if (params.get('study') !== saved.id) setParams({ study: saved.id }, { replace: true });
  };

  const duplicate = async () => {
    const copy = await studyStore.save(duplicateStudy(study));
    setParams({ study: copy.id });
  };

  const resetView = () => {
    patch({ layerVisibility: defaultLayerVisibility(study.formatId), treatmentId: 'static-board' });
    setFocusId(null);
    setPreviewKey((k) => k + 1);
  };

  const annoTabs: Array<{ id: AnnoTab; label: string; show: boolean }> = [
    { id: 'meaning', label: 'Candidates', show: true },
    { id: 'sound', label: 'Sound', show: true },
    { id: 'connections', label: 'Connections', show: true },
    { id: 'references', label: 'References', show: true },
    { id: 'zones', label: 'Zones', show: study.formatId === 'verse-atlas' },
  ];

  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-24 pt-8 md:px-6">
      {/* Header */}
      <header className="mb-6 flex flex-col gap-5 border-b border-white/[0.07] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-px w-6 bg-gold/60" />
            <span className="font-mono-meta text-[11px] uppercase tracking-[0.28em] text-gold">Poetic Piction</span>
          </div>
          <h1 className="font-display text-3xl leading-tight text-offwhite md:text-[2.6rem]">See the bar. <em className="text-gold-bright">Read the picture.</em></h1>
          <p className="mt-2 font-mono-meta text-xs uppercase tracking-wider text-smoke">{source.artist} — {source.song}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to={songHref} className="inline-flex items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.03] px-3 py-1.5 font-mono-meta text-[11px] uppercase tracking-wider text-smoke transition-colors hover:border-gold/40 hover:text-parchment">
            <ArrowLeft className="size-3" /> Back to Song
          </Link>
          <GhostButton onClick={duplicate} title="Derivative keeps the episode ID"><Copy className="size-3" /> Duplicate</GhostButton>
          <GhostButton onClick={resetView}><RotateCcw className="size-3" /> Reset View</GhostButton>
          <button type="button" onClick={save} className="inline-flex items-center gap-1.5 rounded-md border border-gold/60 bg-gold/15 px-3.5 py-1.5 font-mono-meta text-[11px] uppercase tracking-wider text-gold transition-colors hover:bg-gold/25">
            <Save className="size-3" /> Save Study
          </button>
          <span className={cn('font-mono-meta text-[10px] uppercase tracking-wider', dirty ? 'text-gold/80' : 'text-smoke/60')}>
            {dirty ? '● Unsaved' : savedAt ? `Saved ${savedAt}` : studyId ? 'Saved' : 'New study'}
          </span>
        </div>
      </header>

      <div className="pp-workspace">
        <div data-zone="format" className="space-y-4">
          <Panel kicker="01" title="Format">
            <FormatSelector value={study.formatId} onChange={(id) => { setStudy((s) => (s ? applyFormat(s, id) : s)); setDirty(true); setFocusId(null); }} />
          </Panel>
          <Panel kicker="02" title="Canvas & sequence">
            <div className="space-y-4">
              <CanvasSelector value={study.canvasId} onChange={(canvasId) => patch({ canvasId })} />
              <SequenceTreatmentControls study={study} onSequence={(sequenceId) => patch({ sequenceId })} onTreatment={(treatmentId) => patch({ treatmentId })} />
            </div>
          </Panel>
        </div>

        <div data-zone="source">
          <Panel kicker="03" title="Source excerpt">
            {study.sourceSnapshot && study.sourceSnapshot !== snapshot && (
              <div role="alert" data-stale-snapshot className="mb-3 space-y-2 rounded-lg border border-dashed border-gold/50 bg-gold/[0.06] p-3 text-[12px] leading-snug text-gold">
                <p>The song's lyrics changed since this excerpt was chosen. Anchors stay stale and the study can't be accepted until you revalidate.</p>
                <GhostButton onClick={() => {
                  const r = revalidateSnapshot(study, song);
                  setRevalidateMsg(r.problems.length ? r.problems.join(' ') : null);
                  if (!r.problems.length) patch(r.study);
                }}>Revalidate against current source</GhostButton>
                {revalidateMsg && <p className="text-[#f19a9a]">{revalidateMsg} Re-select the excerpt.</p>}
              </div>
            )}
            <SourceExcerptSelector lines={lines} study={study} support={support} onSelect={selectLines} onScope={setScope} onToggleKey={toggleKey} onPinDetection={(key, pin) => patch({ detectionOccurrences: { ...study.detectionOccurrences, [key]: pin } })} />
          </Panel>
        </div>

        <div data-zone="preview" className="min-w-0">
          <div className="rounded-2xl border border-white/[0.07] bg-black/30 p-3 md:p-5">
            <div className="mb-3 flex items-center justify-between font-mono-meta text-[10px] uppercase tracking-[0.2em] text-smoke">
              <span>Live board · {getFormat(study.formatId)?.name}</span>
              <span>{study.treatmentId.replace('-', ' ')}</span>
            </div>
            <div className="overflow-x-auto">
              <div className="min-w-[320px]">
                <PoeticPictionPreview key={`${previewKey}:${study.formatId}:${study.treatmentId}`} study={study} source={source} support={support} focusId={focusId} onFocus={setFocusId} />
              </div>
            </div>
          </div>
        </div>

        <div data-zone="layers" className="space-y-4">
          <Panel kicker="04" title="Layers">
            <LayerControls study={study} onToggle={toggleLayer} onToggleUnavailable={toggleUnavailable} />
          </Panel>
          <Panel kicker="05" title="Annotations">
            <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 border-b border-white/[0.06] font-mono-meta text-[10px] uppercase tracking-wider">
              {annoTabs.filter((t) => t.show).map((t) => (
                <button key={t.id} type="button" onClick={() => setTab(t.id)} className={cn('-mb-px border-b pb-1.5', tab === t.id ? 'border-gold text-gold' : 'border-transparent text-smoke hover:text-parchment')}>{t.label}</button>
              ))}
            </div>
            {tab === 'meaning' && <CandidateEditor study={study} song={song} onChange={(entendreCandidates) => patch({ entendreCandidates })} />}
            {tab === 'sound' && <SoundSpanEditor study={study} onChange={(soundSpans) => patch({ soundSpans })} />}
            {tab === 'connections' && <ConnectionEditor study={study} onChange={(connections) => patch({ connections })} />}
            {tab === 'references' && <ReferenceEditor study={study} support={support} onChange={(references) => patch({ references })} />}
            {tab === 'zones' && <ZoneEditor study={study} onChange={(zones) => patch({ zones })} />}
          </Panel>
        </div>

        <div data-zone="modules">
          <Panel kicker="06" title="Visual modules">
            <ImageModuleEditor refs={study.sourceLines} modules={study.imageModules} onChange={(imageModules) => patch({ imageModules })} />
          </Panel>
        </div>

        <div data-zone="status">
          <Panel kicker="07" title="Study status">
            <StudyStatusPanel study={study} validation={validation} onPatch={patch} />
          </Panel>
        </div>
      </div>
    </div>
  );
}

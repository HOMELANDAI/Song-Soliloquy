// Creating / re-formatting / duplicating study records.
import { getFormat } from './registry';
import type { PoeticPictionFormatId, PoeticPictionLayerId, PoeticPictionStudy } from './types';

const uid = (p: string) =>
  `${p}-${typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`;

export const newId = uid;

/** Primary layers on, optional layers off — per registry. */
export function defaultLayerVisibility(formatId: PoeticPictionFormatId): Partial<Record<PoeticPictionLayerId, boolean>> {
  const f = getFormat(formatId);
  const vis: Partial<Record<PoeticPictionLayerId, boolean>> = {};
  f?.optional_layers.forEach((l) => (vis[l] = false));
  f?.primary_layers.forEach((l) => (vis[l] = true));
  return vis;
}

export function createStudy(input: {
  episodeId: string;
  songSlug: string;
  artist: string;
  song: string;
  formatId?: PoeticPictionFormatId;
}): PoeticPictionStudy {
  const formatId = input.formatId ?? 'bar-anatomy';
  const f = getFormat(formatId)!;
  const now = new Date().toISOString();
  return {
    schemaVersion: 'poetic-pictionary/study-v1.0',
    id: uid('pps'),
    episodeId: input.episodeId,
    episodeTitle: '',
    songSlug: input.songSlug,
    artist: input.artist,
    song: input.song,
    formatId,
    scopeId: f.default_scope,
    sequenceId: f.default_sequence,
    treatmentId: 'static-board',
    canvasId: 'portrait',
    sourceLines: [],
    exactExcerpt: [],
    selectedFigurativeKeys: [],
    selectedEntendreKeys: [],
    selectedBarKeys: [],
    soundSpans: [],
    connections: [],
    references: [],
    imageModules: [],
    synthesis: '',
    state: 'candidate',
    createdAt: now,
    updatedAt: now,
    layerVisibility: defaultLayerVisibility(formatId),
    unavailableLayers: [],
    revision: 1,
    upstreamFlags: [],
  };
}

/** Switch format: registry default scope + sequence, primary layers on, optional off. */
export function applyFormat(study: PoeticPictionStudy, formatId: PoeticPictionFormatId): PoeticPictionStudy {
  const f = getFormat(formatId);
  if (!f) return study;
  return {
    ...study,
    formatId,
    scopeId: f.default_scope,
    sequenceId: f.default_sequence,
    layerVisibility: defaultLayerVisibility(formatId),
    unavailableLayers: [],
    state: study.state === 'accepted' ? 'candidate' : study.state,
  };
}

/** A derivative keeps the episode ID (same source study, new adaptation). */
export function duplicateStudy(study: PoeticPictionStudy): PoeticPictionStudy {
  const now = new Date().toISOString();
  return {
    ...structuredClone(study),
    id: uid('pps'),
    derivedFrom: study.id,
    state: 'candidate',
    revision: (study.revision ?? 1) + 1,
    createdAt: now,
    updatedAt: now,
  };
}

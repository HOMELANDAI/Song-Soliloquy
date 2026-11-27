// Registry naming — naming.public_series_format "Poetic Pictionary / {Format Name}",
// PP-### episode IDs, and the registry asset filename pattern.
import { getFormat, REGISTRY } from './registry';
import type { PoeticPictionStudy } from './types';

export function slugifyName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function publicSeriesTitle(formatId: string): string {
  const name = getFormat(formatId)?.name ?? formatId;
  return `${REGISTRY.seriesName} / ${name}`;
}

export function sourceCredit(artist: string, song: string): string {
  return `${artist} - ${song}`;
}

export function formatEpisodeId(n: number): string {
  return `PP-${String(Math.max(1, Math.floor(n))).padStart(3, '0')}`;
}

export function episodeNumber(episodeId: string): number {
  const m = /^PP-(\d+)$/.exec(episodeId);
  return m ? Number(m[1]) : 0;
}

/** Next unused episode number across ALL stored studies. */
export function nextEpisodeId(existing: Pick<PoeticPictionStudy, 'episodeId'>[]): string {
  const max = existing.reduce((m, s) => Math.max(m, episodeNumber(s.episodeId)), 0);
  return formatEpisodeId(max + 1);
}

export function assetFilename(
  study: Pick<PoeticPictionStudy, 'episodeId' | 'artist' | 'song' | 'formatId' | 'canvasId' | 'sequenceId' | 'revision'>,
  extension = 'png'
): string {
  const num = String(episodeNumber(study.episodeId)).padStart(3, '0');
  const code = (getFormat(study.formatId)?.code ?? study.formatId).toLowerCase();
  const rev = String(Math.max(1, study.revision ?? 1)).padStart(2, '0');
  return `pp-${num}-${slugifyName(study.artist)}-${slugifyName(study.song)}-${code}-${study.canvasId}-${study.sequenceId}-v${rev}.${extension.replace(/^\./, '')}`;
}

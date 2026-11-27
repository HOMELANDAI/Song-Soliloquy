// Poetic Piction study persistence — SEPARATE from canonical song storage.
// Preview fallback: localStorage under its own key. Songs are never touched.
import type { PoeticPictionStudy } from './types';

export const STUDY_STORAGE_KEY = 'song-soliloquy.poeticPictionStudies.v1';

export interface PoeticPictionStudyStore {
  list(songSlug?: string): Promise<PoeticPictionStudy[]>;
  get(id: string): Promise<PoeticPictionStudy | null>;
  save(study: PoeticPictionStudy): Promise<PoeticPictionStudy>;
  remove(id: string): Promise<void>;
}

type KV = Pick<Storage, 'getItem' | 'setItem'>;

function memoryStorage(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

export function createLocalStudyStore(storage?: KV): PoeticPictionStudyStore {
  const kv: KV = storage ?? (typeof localStorage !== 'undefined' ? localStorage : memoryStorage());

  const readAll = (): PoeticPictionStudy[] => {
    try {
      const parsed = JSON.parse(kv.getItem(STUDY_STORAGE_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  const writeAll = (all: PoeticPictionStudy[]) => kv.setItem(STUDY_STORAGE_KEY, JSON.stringify(all));

  return {
    async list(songSlug) {
      const all = readAll();
      return (songSlug ? all.filter((s) => s.songSlug === songSlug) : all)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async get(id) {
      return readAll().find((s) => s.id === id) ?? null;
    },
    async save(study) {
      const saved = { ...study, updatedAt: new Date().toISOString() };
      const all = readAll().filter((s) => s.id !== study.id);
      writeAll([...all, saved]);
      return saved;
    },
    async remove(id) {
      writeAll(readAll().filter((s) => s.id !== id));
    },
  };
}

export const studyStore: PoeticPictionStudyStore = createLocalStudyStore();

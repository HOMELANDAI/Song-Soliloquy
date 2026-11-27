import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getAllSongAnalyses, resolveSongAnalysis } from "../lib/songResolver";
import {
  getUploadedSongAnalyses,
  saveUploadedSongAnalysis,
  removeUploadedSongAnalysis,
} from "../lib/uploadedSongStore";
import { getSongDetailHref } from "../lib/songLinks";
import type { StoredSong } from "../lib/songTypes";
import { saveSong, updateSongStatus, deleteSong, type PublicationStatus } from "../lib/api";

// SongSummary type for the Library list view
export type { PublicationStatus };
export type SongSummary = {
  id: string; title: string; artist: string; producer: string; project: string;
  release_date: string; main_themes: string[]; overall_mood: string;
  hottest_bar_score: number; hottest_bar_preview: string; key_bars_count: number;
  publication_status: PublicationStatus; uploaded_at: string; canonicalSlug: string;
};

interface ScratchpadItem { id: string; text: string; bucket: string; }

interface AnalysisStore {
  loading: boolean;
  /** All songs (static demos + localStorage uploads). */
  analyses: StoredSong[];
  /** Resolve any locator (canonical slug, alias, id, filename slug …) synchronously. */
  getBySlug: (locator: string) => StoredSong | undefined;
  getById: (locator: string) => StoredSong | undefined;
  /** Add a new uploaded analysis — saves to localStorage AND updates React state. */
  addAnalysis: (song: StoredSong) => Promise<void>;
  setStatus: (id: string, status: PublicationStatus) => Promise<void>;
  removeAnalysis: (id: string) => Promise<void>;
  scratchpad: ScratchpadItem[];
  pinToScratchpad: (text: string, bucket: string) => void;
  removeFromScratchpad: (id: string) => void;
}

const Ctx = createContext<AnalysisStore | null>(null);

export function AnalysisProvider({ children }: { children: ReactNode }) {
  // Initialise synchronously from static songs + localStorage so the UI
  // is populated on the very first render (no flicker / not-found).
  const [analyses, setAnalyses] = useState<StoredSong[]>(() =>
    getAllSongAnalyses()
  );
  const [loading, setLoading] = useState(false);
  const [scratchpad, setScratchpad] = useState<ScratchpadItem[]>([]);

  // Background: seed Supabase on first run (best-effort, never blocks UI)
  useEffect(() => {
    const seed = async () => {
      try {
        const { listSongs } = await import("../lib/api");
        const list = await listSongs().catch(() => []);
        if (list.length === 0) {
          const { DEMO_ANALYSES } = await import("../data/demoAnalyses");
          for (const a of DEMO_ANALYSES) {
            await saveSong({ ...a, publication_status: "published" }).catch(() => {});
          }
        }
      } catch {}
    };
    seed();
  }, []);

  // ── Resolver ────────────────────────────────────────────────────────────
  const getBySlug = (locator: string): StoredSong | undefined => {
    // 1. Check current React state (fast, already in memory)
    const inState = analyses.find((s) => {
      const locs = [s.id, s.slug, s.canonicalSlug, ...(s.slugAliases ?? []), ...(s.slug_aliases ?? []), s.sourceFilenameSlug];
      return locs.includes(locator);
    });
    if (inState) return inState;

    // 2. Re-read localStorage in case it was written by a different tab/mount
    const fromResolver = resolveSongAnalysis(locator);
    if (fromResolver) {
      // Hydrate state so future calls are instant
      setAnalyses((prev) => {
        if (prev.some((s) => s.id === fromResolver.id)) return prev;
        return [fromResolver, ...prev];
      });
    }
    return fromResolver;
  };
  const getById = getBySlug;

  // ── Mutations ────────────────────────────────────────────────────────────
  const addAnalysis = async (song: StoredSong): Promise<void> => {
    // 1. Persist to localStorage immediately (survives refreshes + route changes)
    saveUploadedSongAnalysis(song);
    // 2. Update React state so the Library re-renders instantly
    setAnalyses((prev) => [song, ...prev.filter((s) => s.id !== song.id)]);
    // 3. Best-effort Supabase sync
    saveSong(song).catch(() => {});
  };

  const setStatus = async (id: string, status: PublicationStatus): Promise<void> => {
    setAnalyses((prev) =>
      prev.map((s) => (s.id === id ? { ...s, publication_status: status } : s))
    );
    // Persist to localStorage
    const updated = getUploadedSongAnalyses().map((s) =>
      s.id === id ? { ...s, publication_status: status } : s
    );
    try { const { saveUploadedSongAnalysis: sv } = await import("../lib/uploadedSongStore"); updated.forEach(sv); } catch {}
    updateSongStatus(id, status).catch(() => {});
  };

  const removeAnalysis = async (id: string): Promise<void> => {
    setAnalyses((prev) => prev.filter((s) => s.id !== id));
    removeUploadedSongAnalysis(id);
    deleteSong(id).catch(() => {});
  };

  const value = useMemo<AnalysisStore>(
    () => ({
      loading, analyses,
      getBySlug, getById,
      addAnalysis, setStatus, removeAnalysis,
      scratchpad,
      pinToScratchpad: (text, bucket) =>
        setScratchpad((prev) => [
          ...prev,
          { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text, bucket },
        ]),
      removeFromScratchpad: (id) =>
        setScratchpad((prev) => prev.filter((p) => p.id !== id)),
    }),
    [loading, analyses, scratchpad] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAnalyses(): AnalysisStore {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAnalyses must be used within AnalysisProvider");
  return ctx;
}

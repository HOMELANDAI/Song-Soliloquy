import { useEffect, useMemo, useState } from "react";
import { useAnalyses } from "../../store/AnalysisStore";
import { getCurrentIdentifier } from "../permissions/permissionsStore";
import { RECOGNITION_SCORE } from "./chambers";
import { readRegistry, saveRecord, subscribeRegistry } from "./registry";
import { analysisIdOf, exhibitIdFor, scoreOf, slugOf } from "./source";
import type { HallRecord } from "./types";

/** Live Hall data: the registry (reactive, cross-tab) merged with the current Library analyses. */
export function useHall() {
  const { analyses } = useAnalyses();
  const [registry, setRegistry] = useState(() => readRegistry());
  useEffect(() => subscribeRegistry(() => setRegistry(readRegistry())), []);

  const songs = useMemo(() => analyses.filter((s: any) => !s.deletedAt && s.status !== "deleted"), [analyses]);
  const records = useMemo(() => Object.values(registry), [registry]);

  const songFor = useMemo(() => {
    const byKey = new Map<string, any>();
    for (const s of songs) {
      byKey.set(exhibitIdFor(s), s);
      byKey.set(analysisIdOf(s), s);
    }
    return (r: HallRecord) => byKey.get(r.exhibit_id) ?? byKey.get(r.source_analysis_id) ?? songs.find((s) => slugOf(s) === r.canonical_song_slug);
  }, [songs]);

  /** Analyses scoring 96+ — candidates for the workflow (not exhibits). */
  const qualifying = useMemo(() => songs.filter((s) => (scoreOf(s) ?? 0) >= RECOGNITION_SCORE), [songs]);
  const inducted = useMemo(() => records.filter((r) => r.induction_status === "inducted"), [records]);
  const recognized = useMemo(() => records.filter((r) => r.induction_status === "recognized"), [records]);

  return { songs, records, registry, songFor, qualifying, inducted, recognized, save: saveRecord, curator: getCurrentIdentifier() || "curator" };
}

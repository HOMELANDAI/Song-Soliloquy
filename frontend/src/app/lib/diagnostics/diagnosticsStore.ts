// Saved Analyze Lyrics results — a store separate from the song library
// (spec §11.4: diagnostics never enter the v1.1 importer or the Library).
import { useCallback, useEffect, useState } from "react";
import type { DiagnosticsInput, DiagnosticsRun } from "./types";

const STORAGE_KEY = "song-soliloquy.lyricDiagnostics.v1";
const CHANGE_EVENT = "song-soliloquy:lyric-diagnostics-changed";
const MAX_ENTRIES = 25;

export interface SavedDiagnostics {
  id: string;
  savedAt: string;
  title: string;
  input: DiagnosticsInput;
  run: DiagnosticsRun;
}

function read(): SavedDiagnostics[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(list: SavedDiagnostics[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    throw new Error("Browser storage is full. Remove an older saved analysis and try again.");
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function runTitle(run: DiagnosticsRun, input?: DiagnosticsInput): string {
  const m = run.diagnostics.source_context?.metadata;
  const song = m?.song || input?.metadata.song.trim();
  const artist = m?.artist || input?.metadata.artist.trim();
  if (song && artist) return `${song} — ${artist}`;
  if (song || artist) return (song || artist) as string;
  const first = run.source.sections[0]?.lines[0]?.text.trim();
  return first ? `“${first.length > 48 ? `${first.slice(0, 48)}…` : first}”` : "Untitled lyrics";
}

export const runId = (run: DiagnosticsRun) => `${run.source.source_id}:${run.completed_at}`;

export function saveDiagnostics(input: DiagnosticsInput, run: DiagnosticsRun): SavedDiagnostics {
  const entry: SavedDiagnostics = { id: runId(run), savedAt: new Date().toISOString(), title: runTitle(run, input), input, run };
  const rest = read().filter((e) => e.id !== entry.id);
  write([entry, ...rest].slice(0, MAX_ENTRIES));
  return entry;
}

export function removeDiagnostics(id: string) {
  write(read().filter((e) => e.id !== id));
}

export function useSavedDiagnostics() {
  const [items, setItems] = useState<SavedDiagnostics[]>(() => read());
  useEffect(() => {
    const sync = () => setItems(read());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const save = useCallback((input: DiagnosticsInput, run: DiagnosticsRun) => saveDiagnostics(input, run), []);
  const remove = useCallback((id: string) => removeDiagnostics(id), []);
  return { items, save, remove };
}

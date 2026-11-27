import { projectId, publicAnonKey } from "../../../utils/supabase/info";
import type { SongAnalysis } from "../data/types";

const BASE = `https://${projectId}.supabase.co/functions/v1/make-server-0aa31684`;

const headers = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${publicAnonKey}`,
};

async function call<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: { ...headers, ...options.headers },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`API ${options.method ?? "GET"} ${path} failed: ${text}`);
  }
  return res.json();
}

// ── Song CRUD ────────────────────────────────────────────────────────────────

export interface SongSummary {
  id: string;
  title: string;
  artist: string;
  producer: string;
  project: string;
  release_date: string;
  main_themes: string[];
  overall_mood: string;
  hottest_bar_score: number;
  hottest_bar_preview: string;
  key_bars_count: number;
  publication_status: PublicationStatus;
  uploaded_at: string;
}

export type PublicationStatus =
  | "draft"
  | "needs_review"
  | "approved"
  | "published"
  | "archived";

export async function listSongs(): Promise<SongSummary[]> {
  return call<SongSummary[]>("/songs");
}

export async function getSong(id: string): Promise<SongAnalysis & { publication_status: PublicationStatus }> {
  return call(`/songs/${id}`);
}

export async function saveSong(
  song: SongAnalysis & { publication_status?: PublicationStatus }
): Promise<{ ok: boolean; id: string }> {
  return call("/songs", {
    method: "POST",
    body: JSON.stringify(song),
  });
}

export async function updateSongStatus(
  id: string,
  publication_status: PublicationStatus
): Promise<{ ok: boolean }> {
  return call(`/songs/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ publication_status }),
  });
}

export async function deleteSong(id: string): Promise<{ ok: boolean }> {
  return call(`/songs/${id}`, { method: "DELETE" });
}

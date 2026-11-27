export const ACTIVITY_LOG_KEY = "song-soliloquy.adminActivityLog.v1";

export type AdminActivityType =
  | "song_created" | "song_updated" | "song_archived" | "song_restored"
  | "song_soft_deleted" | "song_permanently_deleted" | "song_replaced"
  | "song_pinned" | "song_unpinned" | "song_reordered";

export interface ActivityLogEntry {
  id: string;
  action: AdminActivityType;
  songId: string;
  songTitle: string;
  timestamp: string;
  details?: string;
}

export function getActivityLog(): ActivityLogEntry[] {
  try {
    const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function appendActivity(entry: Omit<ActivityLogEntry, "id" | "timestamp">): void {
  try {
    const log = getActivityLog();
    log.unshift({
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
    });
    // Keep last 200 entries
    localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(log.slice(0, 200)));
  } catch {}
}

/**
 * Bar of the Day — localStorage persistence.
 * Votes are one-per-browser (device token). Determined users can vote more
 * than once via private browsing or clearing storage — this is known and
 * documented; we do not claim stronger integrity.
 */
import type { Ballot, Vote, BarOfTheDay, BallotCandidate } from "./botdTypes";

const BALLOTS_KEY   = "ss.botd.ballots";
const VOTES_KEY     = "ss.botd.votes";
const HISTORY_KEY   = "ss.botd.barOfTheDay";
const TOKEN_KEY     = "ss.botd.deviceToken";

// ── Device token ─────────────────────────────────────────────────────────────

export function getDeviceToken(): string {
  try {
    const existing = localStorage.getItem(TOKEN_KEY);
    if (existing) return existing;
    const token = typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(TOKEN_KEY, token);
    return token;
  } catch { return "anonymous"; }
}

// ── Ballots ───────────────────────────────────────────────────────────────────

function readBallots(): Ballot[] {
  try { return JSON.parse(localStorage.getItem(BALLOTS_KEY) || "[]"); } catch { return []; }
}
function writeBallots(b: Ballot[]) {
  try { localStorage.setItem(BALLOTS_KEY, JSON.stringify(b)); } catch {}
}

export function getBallots(): Ballot[] { return readBallots(); }

export function getOpenBallot(): Ballot | null {
  return readBallots().find((b) => b.status === "open") ?? null;
}

export function getBallotById(id: string): Ballot | null {
  return readBallots().find((b) => b.id === id) ?? null;
}

export function saveBallot(ballot: Ballot): void {
  const all = readBallots();
  const idx = all.findIndex((b) => b.id === ballot.id);
  if (idx >= 0) all[idx] = { ...ballot, updatedAt: new Date().toISOString() };
  else all.unshift({ ...ballot, updatedAt: new Date().toISOString() });
  writeBallots(all);
}

export function createBallot(candidates: BallotCandidate[]): Ballot {
  const ballot: Ballot = {
    id: `ballot-${Date.now().toString(36)}`,
    status: "draft",
    candidates,
    openAt: null, closeAt: null, winnerId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  saveBallot(ballot);
  return ballot;
}

export function openBallot(id: string): boolean {
  const all = readBallots();
  if (all.some((b) => b.status === "open")) return false; // only one open at a time
  const idx = all.findIndex((b) => b.id === id);
  if (idx < 0) return false;
  all[idx] = { ...all[idx], status: "open", openAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  writeBallots(all);
  return true;
}

export function closeBallot(id: string): Ballot | null {
  const all = readBallots();
  const idx = all.findIndex((b) => b.id === id);
  if (idx < 0) return null;
  const ballot = all[idx];
  // Tally votes from votes store
  const votes = readVotes().filter((v) => v.ballotId === id);
  const tally = new Map<string, number>();
  for (const v of votes) tally.set(v.candidateId, (tally.get(v.candidateId) ?? 0) + 1);

  const updated: Ballot = {
    ...ballot,
    status: "closed",
    closeAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    candidates: ballot.candidates.map((c) => ({ ...c, votes: tally.get(c.id) ?? 0 })),
    winnerId: [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  };
  all[idx] = updated;
  writeBallots(all);
  return updated;
}

export function promoteBallot(id: string, overrideWinnerId?: string): BarOfTheDay | null {
  const all = readBallots();
  const idx = all.findIndex((b) => b.id === id);
  if (idx < 0) return null;
  const ballot = all[idx];
  const winnerId = overrideWinnerId ?? ballot.winnerId;
  const winner = ballot.candidates.find((c) => c.id === winnerId);
  if (!winner) return null;

  all[idx] = { ...ballot, status: "promoted", winnerId, promoted: true, updatedAt: new Date().toISOString() };
  writeBallots(all);

  const botd: BarOfTheDay = {
    id: `botd-${Date.now().toString(36)}`,
    date: new Date().toISOString().slice(0, 10),
    quote: winner.quote,
    artist: winner.artist,
    songTitle: winner.songTitle,
    songId: winner.songId,
    votes: winner.votes,
    ballotId: id,
    promotedAt: new Date().toISOString(),
  };
  const history = readHistory();
  history.unshift(botd);
  writeHistory(history.slice(0, 100));
  return botd;
}

// ── Votes ─────────────────────────────────────────────────────────────────────

function readVotes(): Vote[] {
  try { return JSON.parse(localStorage.getItem(VOTES_KEY) || "[]"); } catch { return []; }
}
function writeVotes(v: Vote[]) {
  try { localStorage.setItem(VOTES_KEY, JSON.stringify(v)); } catch {}
}

/** Returns the candidateId the device voted for in this ballot, or null. */
export function getMyVote(ballotId: string): string | null {
  const token = getDeviceToken();
  return readVotes().find((v) => v.ballotId === ballotId && v.deviceToken === token)?.candidateId ?? null;
}

/**
 * Cast a vote. Returns the updated ballot with tallied votes, or null if
 * already voted or ballot not open.
 */
export function castVote(ballotId: string, candidateId: string): Ballot | null {
  const token = getDeviceToken();
  const existing = readVotes().find((v) => v.ballotId === ballotId && v.deviceToken === token);
  if (existing) return null; // already voted from this browser

  const ballot = getBallotById(ballotId);
  if (!ballot || ballot.status !== "open") return null;
  if (!ballot.candidates.some((c) => c.id === candidateId)) return null;

  const votes = readVotes();
  votes.push({ ballotId, candidateId, deviceToken: token, timestamp: new Date().toISOString() });
  writeVotes(votes);

  // Return ballot with live tally
  return getLiveTally(ballotId);
}

/** Returns ballot with current vote counts without casting a new vote. */
export function getLiveTally(ballotId: string): Ballot | null {
  const ballot = getBallotById(ballotId);
  if (!ballot) return null;
  const votes = readVotes().filter((v) => v.ballotId === ballotId);
  const tally = new Map<string, number>();
  for (const v of votes) tally.set(v.candidateId, (tally.get(v.candidateId) ?? 0) + 1);
  return {
    ...ballot,
    candidates: ballot.candidates.map((c) => ({ ...c, votes: tally.get(c.id) ?? 0 })),
  };
}

// ── Bar of the Day history ────────────────────────────────────────────────────

function readHistory(): BarOfTheDay[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"); } catch { return []; }
}
function writeHistory(h: BarOfTheDay[]) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(h)); } catch {}
}

export function getBotdHistory(): BarOfTheDay[] { return readHistory(); }

export function getCurrentBotd(): BarOfTheDay | null {
  return readHistory()[0] ?? null;
}

/** Song IDs used as BOTD in the last N days. */
export function getRecentBotdSongIds(days = 14): Set<string> {
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  return new Set(
    readHistory()
      .filter((b) => b.date >= cutoff)
      .map((b) => b.songId)
  );
}

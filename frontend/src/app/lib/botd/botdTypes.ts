export interface BallotCandidate {
  id: string;
  songId: string;
  quote: string;
  artist: string;
  songTitle: string;
  whyItHits: string;
  votes: number;
}

export type BallotStatus = "draft" | "open" | "closed" | "promoted";

export interface Ballot {
  id: string;
  status: BallotStatus;
  candidates: BallotCandidate[];
  openAt?: string | null;
  closeAt?: string | null;
  createdAt: string;
  updatedAt: string;
  /** candidateId of the winner (set on close/promote) */
  winnerId?: string | null;
  /** If admin overrode the winner */
  promoted?: boolean;
}

export interface Vote {
  ballotId: string;
  candidateId: string;
  deviceToken: string;
  timestamp: string;
}

export interface BarOfTheDay {
  id: string;
  date: string;           // YYYY-MM-DD
  quote: string;
  artist: string;
  songTitle: string;
  songId: string;
  votes: number;
  ballotId: string;
  promotedAt: string;
}

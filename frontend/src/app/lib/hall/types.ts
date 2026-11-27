import type { ChamberScore } from "./chambers";

export type HallStatus = "recognized" | "eligible" | "under-review" | "inducted" | "deferred" | "rejected" | "withdrawn";

export const STATUS_LABEL: Record<HallStatus, string> = {
  recognized: "Recognized — score 96",
  eligible: "Eligible candidate",
  "under-review": "Under review",
  inducted: "Inducted",
  deferred: "Deferred",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

export interface HallReviewEvent {
  id: string;
  at: string;
  by: string;
  action: "opened" | "status" | "rationale" | "score" | "induction-date" | "independent-review" | "assets" | "source-accepted";
  from?: string;
  to?: string;
  note?: string;
}

export interface IndependentReview {
  id: string;
  reviewer: string;
  at: string;
  recommendation: "approve" | "withhold";
  comparativeJustification: string;
}

/** One Hall exhibit record. Separate from song analyses; source fields are a snapshot. */
export interface HallRecord {
  exhibit_id: string;
  source_analysis_id: string;
  canonical_song_slug: string;
  /** Fingerprint of the source hottest bar + lyrics at the last curatorial acceptance. */
  source_analysis_revision: string;
  artist: string;
  song: string;
  project?: string;
  release_date?: string;
  lyric_excerpt: string;
  original_score: number;
  approved_score: number | null;
  scoring_rubric_version: string;
  chamber: ChamberScore | null;
  induction_status: HallStatus;
  induction_date: string | null;
  /** Sequential public exhibit number, assigned at induction/recognition. */
  exhibit_number: number | null;
  curator_rationale: string;
  review_history: HallReviewEvent[];
  independent_reviews: IndependentReview[];
  poetic_piction_asset_ids: string[];
  created_at: string;
  updated_at: string;
}

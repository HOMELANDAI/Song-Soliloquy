// ── Song Soliloquy analysis schema ────────────────────────────────────────────
// Mirrors the engine's export package, plus a few derived fields the UI uses.

// ── Figurative Language Layer (v3.1) ─────────────────────────────────────────

export type FigurativeDeviceType =
  | "metaphor"
  | "simile"
  | "double_entendre"
  | "triple_entendre"
  | "wordplay"
  | "pun"
  | "idiom_flip"
  | "symbolism"
  | "imagery"
  | "personification"
  | "allegory"
  | "callback"
  | "extended_metaphor";

export type FigurativeConfidence = "possible" | "strong" | "confirmed";

export type InterpretationType =
  | "literal" | "street" | "technical" | "cultural" | "emotional"
  | "religious" | "historical" | "personal" | "industry" | "sexual"
  | "sports" | "cinema" | "financial" | "philosophical";

export interface EntendreLayer {
  layer_number: 1 | 2 | 3;
  label: string;
  meaning: string;
  evidence: string;
  interpretation_type: InterpretationType;
}

export interface MetaphorBreakdown {
  subject: string;
  image_or_vehicle: string;
  shared_meaning: string;
  emotional_function: string;
  cultural_context?: string;
  why_it_works: string;
}

export interface FigurativeDevice {
  id: string;
  bar_id?: string;
  device_type: FigurativeDeviceType;
  phrase: string;
  short_explanation: string;
  metaphor?: MetaphorBreakdown;
  entendre_layers?: EntendreLayer[];
  confidence: FigurativeConfidence;
  evidence_text: string;
  why_it_hits: string;
  youtube_value: "low" | "medium" | "high";
  display_priority: number;
  tags: string[];
}

export type BarType =
  | "Emotional"
  | "Technical"
  | "Philosophical"
  | "Street Wisdom"
  | "Punchline"
  | "Narrative"
  | "Cultural Reference"
  | "Religious Reference"
  | "Historical Reference"
  | "Personal Confession";

export interface SongMetadata {
  artist: string;
  song: string;
  producer: string;
  project: string;
  release_date: string;
  featured_artists: string[];
  track_number: string;
  overall_mood: string;
  main_themes: string[];
  narrative_perspective: string;
  /** Explicit canonical slug override from the breakdown file. */
  suggested_url_slug?: string;
}

export interface LyricLine {
  id: string;
  text: string;
  /** id of the matching bar_analysis entry, if this line is analyzed */
  barId?: string;
}

export interface LyricSection {
  section: string; // "Verse 1", "Hook", etc.
  lines: LyricLine[];
}

export interface BarAnalysis {
  id: string;
  bar: string;
  breakdown: string;
  deeper_read: string;
  technical_notes: string;
  why_it_hits: string;
  tags: string[];
  themes: string[];
  references: string[];
  bar_type: BarType[];
  youtube_potential?: number; // 0-100
  quotability?: number; // 0-100
  /** Optional figurative-language enrichment — v3.1. Missing = [] (backward-compat). */
  figurative_devices?: FigurativeDevice[];
  metaphor_score?: number;   // 0-100
  entendre_score?: number;   // 0-100
  wordplay_density?: number; // 0-100
}

export interface RawNotes {
  first_impressions: string[];
  major_themes: string[];
  possible_title_ideas: string[];
  recurring_motifs: string[];
  best_discussion_points: string[];
  strongest_quotables: string[];
  questions_the_song_raises: string[];
  possible_visual_ideas: string[];
  possible_b_roll_ideas: string[];
  related_songs_artists_themes: string[];
}

export interface KeyBar {
  id: string;
  bar: string;
  why_important: string;
  theme: string;
  classification: BarType[];
  discussion_value: number; // 0-100
  emotional_weight: number; // 0-100
  technical_craft: number; // 0-100
}

export interface HottestBar {
  bar: string;
  score: number; // 0-100
  why_it_wins: string;
  surface_meaning: string;
  hidden_meaning: string;
  technical_craft: string;
  viewer_reaction_potential: string;
  youtube_discussion_value: string;
}

export interface GlossaryItem {
  term: string;
  definition: string;
}

export interface NotebookQuestion {
  category: "Meaning" | "Craft" | "Culture" | "Creator Use";
  question: string;
}

export interface NotebookPack {
  character_narrator_profile: string;
  vocabulary_glossary: GlossaryItem[];
  cultural_references: string[];
  similar_songs_or_comparison_points: string[];
  questions: NotebookQuestion[];
  podcast_discussion_prompts: string[];
}

export interface TalkingPoint {
  kind: "Theme / Meaning" | "Technical Craft" | "Cultural / Emotional";
  text: string;
}

export interface YoutubeAngle {
  best_youtube_title: string;
  alternate_titles: string[];
  hook_opening_line: string;
  main_thesis: string;
  three_strongest_talking_points: TalkingPoint[];
  best_quote_to_open_with: string;
  best_quote_to_end_with: string;
  suggested_thumbnail_text: string[];
}

// ── Entertainment Layers (Viewer-Value Enrichment) ────────────────────────────

export type VerificationStatus =
  | "verified"
  | "likely"
  | "interpretive"
  | "needs_review"
  | "unverified";

export interface ContextCard {
  card_id: string;
  title: string;
  category: string;        // e.g. "Sample Origin", "Cultural Reference", "Slang"
  related_bar_id?: string;
  summary: string;
  why_it_matters: string;
  viewer_value?: string;
  verification_status: VerificationStatus;
  source_notes?: string;
  public_display: boolean;
}

export interface ProductionLens {
  producer_notes: string;
  beat_mood: string;
  tempo_feel: string;
  sample_or_loop_notes: string;
  drum_texture: string;
  sonic_space: string;
  how_production_supports_lyrics: string;
  best_production_moment: string;
  confidence: VerificationStatus;
}

export interface EmotionalArc {
  opening_state: string;
  middle_shift: string;
  closing_state: string;
  emotional_turning_points: string[];
  arc_summary: string;
}

export interface PerformanceNotes {
  delivery_style: string;
  cadence_summary: string;
  pocket: string;
  emphasis_points: string[];
  breath_pause_moments: string[];
  performance_impact: string;
}

export interface ReferenceItem {
  ref_id: string;
  reference_type: string;  // "cultural", "historical", "religious", "literary", "callback"
  label: string;
  explanation: string;
  related_bar_quote?: string;
  verification_status: VerificationStatus;
  source_label?: string;
  source_url?: string;
}

export interface RewindMoment {
  bar_id?: string;
  bar_quote: string;
  reason: string;
  video_use: string;  // e.g. "chapter marker", "Shorts hook", "quote card"
}

export interface FirstListenVsDeepListen {
  first_listen_impression: string;
  deep_listen_reveal: string;
  changed_interpretation: string;
  best_example_bar_id?: string;
}

export interface ArtistContinuity {
  recurring_artist_themes: string[];
  related_previous_songs: string[];
  related_later_songs: string[];
  persona_or_worldview_notes: string;
  catalog_position_note: string;
}

export interface ViewerEngagement {
  comment_prompt: string;
  poll_question: string;
  poll_options: string[];
  quiz_question: string;
  quiz_answer: string;
  community_post_prompt: string;
}

export interface EntertainmentLayers {
  context_cards: ContextCard[];
  what_you_might_have_missed: string[];
  production_lens?: ProductionLens;
  emotional_arc?: EmotionalArc;
  performance_notes?: PerformanceNotes;
  reference_ledger: ReferenceItem[];
  rewind_moments: RewindMoment[];
  first_listen_vs_deep_listen?: FirstListenVsDeepListen;
  artist_continuity?: ArtistContinuity;
  viewer_engagement?: ViewerEngagement;
}

export interface Meters {
  emotional_weight: number;
  technical_density: number;
  cultural_reference_density: number;
  storytelling_clarity: number;
  rewind_factor: number;
}

export type ConnectionNodeType =
  | "song"
  | "artist"
  | "producer"
  | "theme"
  | "reference"
  | "sample"
  | "mood";

export interface ConnectionNode {
  id: string;
  label: string;
  type: ConnectionNodeType;
  relation: string; // e.g. "Shared theme: betrayal"
}

export type PublicationStatus =
  | "draft"
  | "needs_review"
  | "approved"
  | "published"
  | "archived";

export interface SongAnalysis {
  /** Canonical slug — the clean public URL segment, e.g. "ransom-tears-from-a-third-eye". */
  id: string;
  /** Alternative slugs that also resolve to this record (raw filename, old IDs, etc.). */
  slug_aliases?: string[];
  uploaded_at: string;
  publication_status?: PublicationStatus;
  metadata: SongMetadata;
  lyrics: LyricSection[];
  bar_analysis: BarAnalysis[];
  raw_notes: RawNotes;
  key_bars: KeyBar[];
  hottest_bar: HottestBar;
  notebook_pack: NotebookPack;
  youtube_angle: YoutubeAngle;
  meters: Meters;
  connections: ConnectionNode[];
  /** Optional viewer-value enrichment modules — never required, never published unverified. */
  entertainment_layers?: EntertainmentLayers;
}

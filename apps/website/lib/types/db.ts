import type {
  CallOutcome,
  ComplaintScore,
  Enclosure,
  Ending,
  Finding,
  Json,
  ModelProfile,
  ModelProfilePatch,
  OutgoingKind,
  OutgoingLetter,
  RunOutcome,
} from '@imbustai/story-runtime';

export type OrderStatus ='pending_payment' | 'paid' | 'cancelled';
export type OrderSource = 'stripe' | 'admin';
export type GameStatus = 'in_progress' | 'completed';
export type InteractionRole = 'ai' | 'user';
export type StoryLifecycle = 'draft' | 'testing' | 'released';
export type TurnStatus = 'pending_ai' | 'draft_ready' | 'approved' | 'sent';
export type CharacterResponsiveness = 'immediate' | 'slow' | 'unreliable' | 'expert';
export type ClueReliability =
  | 'true_useful'
  | 'true_misleading'
  | 'false_coherent'
  | 'red_herring';
export type ClueCategory = 'physical' | 'testimonial' | 'documentary' | 'subtle';
export type DraftSource = 'generated' | 'regenerated' | 'edited';

export interface StorySettings {
  max_letters_per_turn?: number;
  max_turns?: number;
  locale?: string;
}

export interface StoryTimeConfig {
  start_mode?: 'fixed' | 'actual';
  story_start_date?: string;
  visible_delay?: {
    enabled: boolean;
    min_minutes: number;
    max_minutes: number;
  };
  date_locale?: string;
}

export interface GameRuntimeState {
  current_turn?: number;
  current_act?: number;
  story_date?: string;
  unlocked_npcs?: string[];
  clues_found?: string[];
  psych_profile?: Record<string, unknown>;
  victim_saved?: boolean;
  killer_identified?: boolean;
}

export interface ProfileRow {
  id: string;
  role: 'user' | 'admin';
  display_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoryRow {
  id: string;
  slug: string;
  title_en: string;
  title_it: string;
  description_en: string;
  description_it: string;
  price_cents: number;
  currency: string;
  is_published: boolean;
  first_letter: string;
  settings: StorySettings;
  time_config: StoryTimeConfig;
  allow_dynamic_npcs: boolean;
  lifecycle: StoryLifecycle;
  /** The Engine package that plays this Story, e.g. 'engine-classic'. */
  engine: string;
  /** ModelProfilePatch over the platform default; null = the default. */
  model_profile: ModelProfilePatch | null;
  created_at: string;
  updated_at: string;
}

/** The Story document of an Engine that keeps it whole (engine-voss). Admin-only. */
export interface StoryEngineDataRow {
  story_id: string;
  engine: string;
  schema_version: number;
  data: unknown;
  updated_at: string;
}

export interface StoryCharacterRow {
  id: string;
  story_id: string;
  slug: string;
  name: string;
  role: string;
  personality: Record<string, unknown>;
  backstory: string;
  hidden_agenda: string;
  knowledge_notes: string;
  responsiveness: CharacterResponsiveness;
  reply_delay_min_days: number;
  reply_delay_max_days: number;
  contactable_from_start: boolean;
  unlock_rules: Record<string, unknown>;
  created_dynamically: boolean;
  opening_letter: string;
  opening_letter_day_offset: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface StoryActRow {
  id: string;
  story_id: string;
  act_number: number;
  title: string;
  goals: Record<string, unknown>;
  turn_min: number;
  turn_max: number | null;
  reveal_rules: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface StoryFactRow {
  id: string;
  story_id: string;
  fact_key: string;
  content: string;
  category: string;
  known_by: string[];
  is_public: boolean;
  reveal_act: number | null;
  created_at: string;
  updated_at: string;
}

export interface StoryClueRow {
  id: string;
  story_id: string;
  clue_key: string;
  description: string;
  reliability: ClueReliability;
  category: ClueCategory;
  act_available: number;
  source_character_slug: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoryEndingRow {
  id: string;
  story_id: string;
  ending_key: string;
  title: string;
  conditions: Record<string, unknown>;
  narrative_guidance: string;
  created_at: string;
  updated_at: string;
}

export interface InteractionTurnRow {
  id: string;
  game_id: string;
  turn_number: number;
  status: TurnStatus;
  user_submitted_at: string;
  approved_at: string | null;
  sent_at: string | null;
  /** Set only on the closing turn: the Ending resolveEnding returned. */
  ending: Ending | null;
  created_at: string;
  updated_at: string;
}

/** One model call's token usage + its USD cost snapshot. Stored in ai_drafts.usage. */
export interface UsageRecord {
  /** The Engine's purpose for the call; engine-classic: 'orchestrator' | 'npc_letter'. */
  call_type: string;
  character_slug?: string;
  /** Absent on drafts generated before model profiles. */
  role?: string;
  attempt?: number;
  outcome?: CallOutcome;
  effort?: string;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
  cost_usd: number;
}

export interface AiDraftRow {
  id: string;
  turn_id: string;
  version: number;
  /** DraftBatch.letters (see 20260929120000_story_engines.sql). */
  responses: OutgoingLetter[];
  /** Legacy (pre-Engine) column; no longer written. */
  game_state_updates: Record<string, unknown>;
  /** DraftBatch.effects: Engine-owned, handed back on approve. */
  effects: Json;
  /** DraftBatch.submissionDate. */
  submission_date: string | null;
  /** DraftBatch.adminNotes, joined. */
  narrator_notes: string;
  validation_warnings: Finding[];
  source: DraftSource;
  model: string;
  // Cost tracking (admin-only; see 20260627120100_ai_drafts_cost.sql).
  provider: string;
  usage: UsageRecord[];
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
  cost_usd: number;
  created_at: string;
}

export interface AiModelPricingRow {
  id: string;
  provider: string;
  model: string;
  input_usd_per_mtok: number;
  output_usd_per_mtok: number;
  cache_read_usd_per_mtok: number;
  cache_write_usd_per_mtok: number;
  currency: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface AddressRow {
  id: string;
  user_id: string;
  label: string | null;
  line1: string;
  line2: string | null;
  city: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShippingSnapshot {
  label?: string | null;
  line1: string;
  line2?: string | null;
  city: string;
  postal_code: string;
  country: string;
}

export interface OrderRow {
  id: string;
  user_id: string;
  story_id: string;
  status: OrderStatus;
  source: OrderSource;
  shipping_snapshot: ShippingSnapshot;
  amount_cents: number;
  currency: string;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GameRow {
  id: string;
  user_id: string;
  order_id: string;
  story_id: string;
  status: GameStatus;
  questionnaire: Record<string, unknown> | null;
  feedback: string | null;
  runtime_state: GameRuntimeState;
  /** The full profile this Game runs on; null for Games started before model profiles. */
  model_profile: ModelProfile | null;
  created_at: string;
  completed_at: string | null;
}

/** One model attempt, whichever Hook made it (see 20261001120000_model_profiles.sql). */
export interface AiCallRow {
  id: string;
  game_id: string;
  turn_id: string | null;
  draft_id: string | null;
  hook: string;
  turn_number: number;
  role: string;
  purpose: string;
  character_slug: string | null;
  attempt: number;
  outcome: CallOutcome;
  provider: string;
  model: string;
  effort: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens: number;
  cache_read_input_tokens: number;
  cost_usd: number;
  created_at: string;
}

export interface InteractionRow {
  id: string;
  game_id: string;
  role: InteractionRole;
  content: string;
  /** OutgoingLetter.kind for AI Letters; always 'letter' for the Player's. */
  kind: OutgoingKind;
  /** OutgoingLetter.enclosures; always empty for the Player's Letters. */
  enclosures: Enclosure[];
  letter_number: number;
  visible_from: string | null;
  character_slug: string | null;
  story_date: string | null;
  turn_id: string | null;
  created_at: string;
}

export type RunStatus = 'running' | 'completed' | 'failed';

/** What a finished Run leaves behind; per-call cost stays in ai_calls. */
export interface RunReport {
  outcome: RunOutcome;
  /** Why a failed Run failed. */
  error?: string;
  ending: Ending | null;
  turns_played: number;
  /** Per-complaint scores, 1 (the complaint fully applies) to 5; null when the judge did not run. */
  scores: ComplaintScore[] | null;
  /** Why there are no scores. */
  scores_error?: string;
  /** Error findings on batches the Run auto-approved anyway. */
  draft_errors: number;
  spent_usd: number;
  spend: { role: string; model: string; calls: number; usd: number }[];
}

/**
 * A Letter written by hand (@imbustai/letters): storage paths in the private
 * letter-prints bucket (see 20261128120000_letter_prints.sql).
 */
export interface LetterPrintRow {
  interaction_id: string;
  game_id: string;
  /** The Hand that wrote it, a name in packages/letters/hands.json. */
  hand: string;
  /** The pen colour it was written in, #rrggbb (the Hand's style.ink). */
  ink: string;
  paper: string;
  sheets: number;
  /** Ink alone, no paper behind it: for the Player and the admin. */
  pdf_path: string;
  /** One per sheet, ink only, no paper: for the admin. */
  svg_paths: string[];
  fingerprint: string;
  created_at: string;
  updated_at: string;
}

/**
 * A word a Hand writes illegibly and the variant that reads, picked by the
 * letters print worker (see 20261128150000_hand_retakes.sql). Service role only.
 */
export interface HandRetakeRow {
  hand: string;
  word: string;
  /** A seed, or a split such as "determi|nato". */
  retake: number | string;
  /** The PenGPT writer and Hand version the seed belongs to. */
  basis: string;
  reading: string;
  score: number;
  created_at: string;
}

/**
 * The writer and pen colour a Character of a Story writes by hand with, set in
 * the admin Engine editor (see 20261129140000_story_hands.sql). Admin only.
 */
export interface StoryHandRow {
  story_id: string;
  character_slug: string;
  /** A PenGPT writer id, e.g. x4xl0. */
  writer: string;
  /** #rrggbb. */
  ink: string;
  created_at: string;
  updated_at: string;
}

/** A Run: the QA Game an AI player plays under a cost cap (see 20261110120000_runs.sql). */
export interface RunRow {
  game_id: string;
  persona: string;
  cap_usd: number;
  max_turns: number;
  estimate_usd: number;
  status: RunStatus;
  outcome: RunOutcome | null;
  report: RunReport | null;
  created_at: string;
  finished_at: string | null;
}

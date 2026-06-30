export type GameStatus = 'setup' | 'active' | 'complete';
export type DisplayMode = 'rules_wizard' | 'team_registration' | 'round_intro' | 'question' | 'scoreboard' | 'tiebreaker';
export type Segment = 'r1' | 'r2' | 'r3' | 'halftime' | 'r4' | 'r5' | 'r6' | 'final';

export interface Game {
  id: number;
  name: string;
  created_at: string;
  status: GameStatus;
  display_mode: DisplayMode;
  rules_wizard_step: number;
  active_question_id: number | null;
  active_round: number | null;
  prev_display_mode: DisplayMode | null;
  prev_rules_wizard_step: number | null;
  prev_active_question_id: number | null;
  prev_active_round: number | null;
  image_revealed: boolean;
  timer_regular: number | null;
  timer_extended: number | null;
  timer_expires_at: string | null;
  scoreboard_revealed_count: number;
  tiebreaker_question: string | null;
}

export interface Team {
  id: number;
  game_id: number;
  name: string;
  players?: string | null;
  tiebreaker_placement?: number | null;
}

export interface Question {
  id: number;
  game_id: number;
  position: number;
  segment: Segment;
  question_number: number | null;
  category: string;
  text: string;
  answer: string;
  choices?: string[] | null;
  image_path?: string | null;
  answer_image_path?: string | null;
  answer_description?: string | null;
}

export interface Wager {
  id: number;
  game_id: number;
  team_id: number;
  question_id: number;
  wager: number | null;
  points_earned: number;
}

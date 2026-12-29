import type { ExamResult } from "./exam-types";

/**
 * Shared domain types for TOEFL Writing Coach.
 * Keep all persistent data structures here so Build a Sentence can be added
 * as a new discriminated-union member without migrating existing records.
 */

export type TaskType = "email" | "discussion";
/** Reserved for v2 (Build a Sentence). Not exposed in v1 UI. */
export type FutureTaskType = TaskType | "sentence";

export type Difficulty = "standard" | "hard";
export type EmailSetting = "academic" | "social";

export const EMAIL_CATEGORIES = [
  "request information",
  "request an extension",
  "report a problem",
  "apologize for a mistake",
  "decline an invitation",
  "recommend someone",
  "invite someone",
  "give feedback",
  "ask to change a schedule",
  "follow up on an application",
  "complain politely about a service",
  "propose a solution to a group problem",
] as const;
export type EmailCategory = (typeof EMAIL_CATEGORIES)[number];

export const DISCUSSION_TOPICS = [
  "education",
  "technology",
  "environment",
  "economics",
  "health",
  "public policy",
  "media",
  "work",
  "science",
  "history",
  "culture",
  "transport",
  "sports",
  "food",
  "cities",
] as const;
export type DiscussionTopic = (typeof DISCUSSION_TOPICS)[number];

export interface EmailPrompt {
  type: "email";
  category: EmailCategory;
  setting: EmailSetting;
  recipient: string;
  situation: string;
  /** Exactly 3 strings, each starting with an action verb. */
  instructions: [string, string, string];
  difficulty: Difficulty;
  time_limit_seconds: 420;
}

export interface StudentPost {
  name: string;
  post: string;
}

export interface DiscussionPrompt {
  type: "discussion";
  course: string;
  professor_post: string;
  student_posts: [StudentPost, StudentPost];
  difficulty: Difficulty;
  time_limit_seconds: 600;
  min_words: 100;
}

export type Prompt = EmailPrompt | DiscussionPrompt;

export type InstructionStatus = "full" | "partial" | "missing";

export interface CriterionResult {
  name: string;
  score: number;
  comment: string;
  /** Exact short quote from the student, or "none". */
  evidence: string;
}

export interface Correction {
  original: string;
  corrected: string;
  rule: string;
}

export interface VocabularyUpgrade {
  original: string;
  upgrade: string;
  example: string;
}

export interface Feedback {
  task_type: TaskType;
  score: number;
  score_label: ScoreLabel;
  criteria: CriterionResult[];
  instruction_check: { instruction: string; status: InstructionStatus; comment: string }[];
  strengths: string[];
  priority_fixes: string[];
  /**
   * 2–4 concrete next steps that name the next score they unlock, e.g.
   * "To raise your score from 3 to 4, add a specific date to your request."
   * At a 5 they read "To keep your score at 5, ...". Older saved attempts may
   * omit this field, so the UI treats it as possibly empty.
   */
  improvement_feedback: string[];
  /** Short label of the criterion holding the score back the most. */
  score_limiter?: string;
  corrections: Correction[];
  vocabulary_upgrades: VocabularyUpgrade[];
  model_response: string;
  word_count: number;
  next_focus: string;
  disclaimer: "Practice estimate, not an official ETS score.";
  /** Which grading engine produced this feedback. Older saved attempts omit it. */
  grader?: "ai" | "builtin";
}

export type ScoreLabel =
  | "Fully successful"
  | "Generally successful"
  | "Partly successful"
  | "Limited"
  | "Unsuccessful"
  | "No credit";

export interface Attempt {
  id: string;
  created_at: string;
  task_type: TaskType;
  prompt: Prompt;
  response: string;
  feedback: Feedback;
  time_used_seconds: number;
  time_limit_seconds: number;
  submitted_over_time: boolean;
  /** Filled in when the student used "Practice my weakest area". */
  target_criterion?: string;
}

export interface PromptSummary {
  type: TaskType;
  category?: string;
  recipient?: string;
  topic?: string;
  keywords: string[];
}

export interface PromptFingerprint {
  fingerprint: string;
  created_at: string;
}

export interface Settings {
  default_timer_on: boolean;
  difficulty: Difficulty;
  dark_mode: boolean;
}

export interface Draft {
  prompt: Prompt;
  response: string;
  /** Epoch ms when "Start writing" was pressed; null if untimed / not started. */
  started_at: number | null;
  elapsed_seconds: number;
  timer_enabled: boolean;
  checked_instructions: boolean[];
  target_criterion?: string;
  saved_at: number;
}

export interface SessionState {
  /** Ordered task types for the 5-prompt mixed session. */
  queue: TaskType[];
  index: number;
  target_criterion?: string;
}

export interface AppData {
  attempts: Attempt[];
  drafts: Partial<Record<TaskType, Draft>>;
  active_prompt: Prompt | null;
  fingerprints: PromptFingerprint[];
  recent_prompts: PromptSummary[];
  settings: Settings;
  session: SessionState | null;
  /** Completed full-exam or single-section practice runs, newest last. */
  exam_results: ExamResult[];
}

export interface GeneratePromptRequest {
  task_type: TaskType;
  difficulty?: Difficulty;
  category?: string;
  recipient?: string;
  topic?: string;
  recent_prompts: PromptSummary[];
  /** Last 200 fingerprints from localStorage for exact-duplicate avoidance. */
  recent_fingerprints?: string[];
  /** Random seed to decorrelate generations. */
  seed: number;
  target_criterion?: string;
}

export interface GradeRequest {
  prompt: Prompt;
  response: string;
  time_used_seconds: number;
  time_limit_seconds: number;
}

export type GeneratePromptResponse = {
  prompt: Prompt;
  source?: "ai" | "builtin";
  notice?: string;
};
export type GradeResponse = {
  feedback: Feedback;
  source?: "ai" | "builtin";
  notice?: string;
  cached?: boolean;
};

import type { DiscussionPrompt, EmailPrompt, Feedback } from "./types";

/**
 * Shared types for the full 2026 TOEFL iBT practice exam.
 *
 * The official test has four sections (Reading, Listening, Writing, Speaking)
 * and reports each section on a 1–6 scale in half bands. These types cover the
 * offline practice forms and the saved reports. Original practice content is
 * generated/app-authored elsewhere; nothing here copies ETS test items.
 */

export type ExamSectionId = "reading" | "listening" | "writing" | "speaking";

export type ExamTaskType =
  | "complete_words"
  | "daily_life"
  | "academic_passage"
  | "choose_response"
  | "conversation"
  | "announcement"
  | "academic_talk"
  | "build_sentence"
  | "email"
  | "discussion"
  | "listen_repeat"
  | "interview";

export type ExamMode = "full" | "section";

/** One scored Reading / Listening / Build-a-Sentence item in a saved report. */
export interface ExamItemRecord {
  id: string;
  task_type: ExamTaskType;
  /** Human-readable module name, e.g. "Complete the Words". */
  module: string;
  /** Groups items that share a passage, conversation, announcement, or talk. */
  stimulus_id: string;
  stimulus_title: string;
  /** e.g. "Blank 2" or "Question 3". */
  item_label: string;
  /** Question text or sentence context used for review. */
  prompt: string;
  user_response: string;
  expected_response: string;
  correct: boolean;
  explanation: string;
  skill?: string;
}

export interface ModuleBreakdown {
  task_type: ExamTaskType;
  label: string;
  /** Points earned in this module (correct items, or rubric points). */
  earned: number;
  /** Points possible in this module (scored items only). */
  possible: number;
  items_correct?: number;
  items_total?: number;
}

export interface SpeakingDimension {
  name: string;
  score: number;
  comment: string;
}

export interface SpeakingItemFeedback {
  /** Practice estimate 0–5 from the transcript/time evidence. */
  score: number;
  dimensions: SpeakingDimension[];
  strengths: string[];
  improvements: string[];
  /** At least two concrete next steps, including how to reach the next band. */
  improvement_feedback: string[];
  /** Original model response or target sentence for study. */
  model_answer: string;
}

export interface SpeakingExamRecord {
  item_id: string;
  task_type: "listen_repeat" | "interview";
  label: string;
  /** Target sentence (repeat) or interview question. */
  prompt: string;
  /** Scenario context for interview questions. */
  context?: string;
  transcript: string;
  duration_seconds: number;
  /** False when no transcript/response was captured or typed. */
  scored: boolean;
  score: number;
  max_score: 5;
  feedback: SpeakingItemFeedback;
}

export interface WritingExamRecord {
  task_type: "email" | "discussion";
  prompt: EmailPrompt | DiscussionPrompt;
  response: string;
  feedback: Feedback;
  time_used_seconds: number;
  time_limit_seconds: number;
  word_count: number;
}

export interface SectionResult {
  section: ExamSectionId;
  label: string;
  raw: number;
  /** Points counted toward the band (excludes unscored speaking items). */
  max_raw: number;
  /** Maximum raw points in the official blueprint for this section. */
  blueprint_max_raw: number;
  percent: number;
  band: number;
  breakdown: ModuleBreakdown[];
  items: ExamItemRecord[];
  speaking_items?: SpeakingExamRecord[];
  writing?: {
    email?: WritingExamRecord;
    discussion?: WritingExamRecord;
  };
  time_used_seconds: number;
  /** Speaking items with no transcript evidence (not counted in max_raw). */
  unscored_count?: number;
}

export interface ExamResult {
  id: string;
  created_at: string;
  seed: number;
  mode: ExamMode;
  section_only?: ExamSectionId;
  sections: SectionResult[];
  /** Average of the four section bands, rounded to the nearest half band. */
  overall_band?: number;
  /** Practice approximation of the transitional 0–120 comparable score. */
  comparable_score?: number;
  elapsed_seconds: number;
  blueprint_version: string;
  disclaimer: "Practice estimate, not an official ETS score.";
}

export interface ExamPickCounts {
  reading: {
    complete_words_passages: number;
    daily_life_sets: number;
    academic_passages: number;
  };
  listening: {
    choose_response: number;
    conversations: number;
    announcements: number;
    talks: number;
  };
  writing: {
    build_sentences: number;
  };
  speaking: {
    listen_repeat: number;
    interviews: number;
  };
}

/* ------------------------------------------------------------------ */
/* In-progress exam session (persisted so a refresh resumes)           */
/* ------------------------------------------------------------------ */

export type WritingPart = "build" | "email" | "discussion";

export interface SpeakingAnswerState {
  transcript: string;
  duration_seconds: number;
}

/**
 * Mutable state of an exam attempt in progress. The question form itself is
 * rebuilt deterministically from `seed` (see `buildExamForm`), so only the
 * student's answers and progress need to be persisted.
 */
export interface ActiveExamSession {
  version: 1;
  seed: number;
  mode: ExamMode;
  section_only?: ExamSectionId;
  /** True when the student chose to practice without timers. */
  untimed: boolean;
  /** Section whose directions or questions are currently showing. */
  current_section: ExamSectionId;
  /** Epoch ms when "Begin section" was pressed; null while on directions. */
  section_started_at: number | null;
  /** Finished sections, newest last. */
  completed: SectionResult[];

  /** Reading answers: Complete-the-Words keys `cw:<passageId>:<blankId>` → typed letters; MCQ key = question id → option index as string. */
  reading_answers: Record<string, string>;
  /** Listening answers: question id → option index. */
  listening_answers: Record<string, number>;
  /** Listening stimuli whose audio finished playing at least once (strict mode plays once). */
  listening_played: Record<string, true>;
  /** Build-a-Sentence answers: item id → tokens in the student's chosen order. */
  build_answers: Record<string, string[]>;
  /** Writing part progress and typed responses. */
  writing: {
    part: WritingPart;
    part_started_at: number | null;
    /** Seconds already spent in completed parts. */
    part_elapsed_seconds: Record<WritingPart, number>;
    email_response: string;
    discussion_response: string;
  };
  /** Speaking transcripts keyed by item id. Missing = skipped/unscored. */
  speaking_answers: Record<string, SpeakingAnswerState>;
}

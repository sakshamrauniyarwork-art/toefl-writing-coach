import {
  EMAIL_CATEGORIES,
  DISCUSSION_TOPICS,
  type ScoreLabel,
} from "./types";
import { formatOfficialDiscussionRubric, TOEFL_SOURCE_URLS } from "./toefl-resources";

export const EMAIL_ACTION_VERBS = [
  "Explain",
  "Describe",
  "Ask",
  "Request",
  "Suggest",
  "Propose",
  "Apologize",
  "Recommend",
  "Invite",
  "Decline",
  "Thank",
  "Offer",
] as const;

export const EMAIL_TIME_LIMIT_SECONDS = 420; // 7:00
export const DISCUSSION_TIME_LIMIT_SECONDS = 600; // 10:00
export const DISCUSSION_MIN_WORDS = 100;
export const MAX_RESPONSE_WORDS = 1200;
export const TIMER_AMBER_AT_SECONDS = 60;
export const MAX_RECENT_PROMPTS = 30;
export const MAX_FINGERPRINTS = 200;
export const GRADE_RATE_LIMIT = 10; // per minute per IP
export const GRADE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const LLM_TIMEOUT_MS = 30_000;
export const OVERLAP_THRESHOLD = 0.4;

export const RECIPIENTS = [
  "Professor Lindqvist",
  "your teaching assistant",
  "the dean's office",
  "library staff",
  "the dormitory manager",
  "your study-abroad advisor",
  "a classmate",
  "your group project partner",
  "the club president",
  "your employer",
  "your landlord",
  "the campus bookstore",
  "the campus IT help desk",
  "a conference organizer",
] as const;

export const EMAIL_CRITERIA = [
  "Task completion",
  "Social conventions",
  "Organization",
  "Language use",
] as const;

export const DISCUSSION_CRITERIA = [
  "Position and support",
  "Engagement with peers",
  "Elaboration",
  "Language use",
] as const;

export const ALL_CRITERIA = [...EMAIL_CRITERIA, ...DISCUSSION_CRITERIA] as const;

export const SCORE_LABELS: Record<number, ScoreLabel> = {
  0: "No credit",
  1: "Unsuccessful",
  2: "Limited",
  3: "Partly successful",
  4: "Generally successful",
  5: "Fully successful",
};

/**
 * Source of truth for the 0–5 holistic scale.
 *
 * - Discussion: the verbatim official ETS "Writing for an Academic Discussion
 *   Rubric" descriptors (from the ETS TOEFL iBT Writing rubrics PDF).
 * - Email: a practice adaptation of the official ETS task description to the
 *   same 0–5 scale; ETS does not publish a separate public email rubric in the
 *   Writing rubrics PDF, so if you have the exact official descriptor text,
 *   paste it here and re-run `npm run test:calibration`.
 */
export const SCORING_GUIDE = `
Sources: ETS TOEFL iBT Writing section (${TOEFL_SOURCE_URLS.writing_section}) and ETS TOEFL iBT Writing rubrics (${TOEFL_SOURCE_URLS.writing_rubrics}), accessed 2026-12-25.
Scale: holistic 0–5 per task.

=== WRITING FOR AN ACADEMIC DISCUSSION — OFFICIAL ETS RUBRIC (verbatim descriptors) ===
${formatOfficialDiscussionRubric()}
=== END OFFICIAL ACADEMIC DISCUSSION RUBRIC ===

=== WRITE AN EMAIL — PRACTICE DESCRIPTORS (0–5) ===
ETS does not publish a separate public email rubric in the Writing rubrics PDF; these descriptors adapt the official task description ("write clearly, stay on topic, and follow basic writing conventions") to the same 0–5 scale. Judge each email on four criteria: Task completion, Social conventions, Organization, Language use.
5 Fully successful: completes all three instructions with specific, relevant details; greeting, register, and closing suit the recipient, with polite requests; states its purpose early and orders ideas logically with clear paragraphs; varied grammar and precise vocabulary, with few errors that never block meaning.
4 Generally successful: completes all three instructions, though one may be slightly thin; appropriate tone; clear organization; some variety in grammar and vocabulary; minor errors that rarely distract.
3 Partly successful: purpose is clear, but at least one instruction is thin or only partially handled; tone or organization slips; repetitive sentence patterns; noticeable errors that occasionally distract. Most learners land here.
2 Limited: one instruction is missing or handled only in a phrase; greeting/closing or register is inappropriate; weak organization; basic vocabulary; frequent errors that cause confusion.
1 Unsuccessful: largely incomplete or disconnected; most instructions missing; tone or format unsuitable for an email; serious errors prevent understanding.
0 No credit: blank, off-topic, unrelated, mostly copied from the prompt, or not in English.

Email — what a 5 does:
1. Completes all three instructions with specific, relevant details.
2. Greeting, register, and closing suit the recipient. Requests are polite (e.g., "Would it be possible to...", "I would be grateful if...").
3. States its purpose early. Ideas follow a logical order with clear paragraphs or transitions.
4. Uses varied grammar and precise vocabulary, with few errors that don't block meaning.
=== END WRITE AN EMAIL DESCRIPTORS ===

Calibration: Be honest. Most learners land on 2 or 3. Give 5 only when every criterion is strong. Give 4 only when nearly all criteria are strong. Do not round up for effort, length, or politeness. When a response sits between two scores, give the lower one.
Hard caps (strict: the student should see the lower score when a cap applies):
- Email: if any instruction is missing, score <= 3.
- Email: if any instruction is only partly covered, score <= 3.
- Email: if the email is under 60 words, score <= 2 (even if all three instructions are mentioned).
- Discussion: if neither student post is engaged, score <= 3; if fewer than two classmates are engaged by name or clear reference, score <= 3.
- Discussion under 100 words: score <= 3. Under 60 words: score <= 2.
- Copying: if more than ~25% of the student's words come from the prompt, score <= 2.
- Either task: two or more criteria scoring 2 or lower cap the holistic score at 2; any criterion scoring 1 or lower caps it at 3 (a zero criterion caps it at 1).
- Off-topic or unrelated response: score 0 or 1.
- 5 requires all four criteria at 4–5 and virtually error-free language; 4 requires at least three criteria at 4–5 and none below 3.
Improvement feedback: every report must include 2–4 concrete steps that name the next score (e.g., "To raise your score from 3 to 4, ..."). Tie each step to the lowest-scoring criterion or a real weakness in this response; never give generic "practice more" advice.
`.trim();

/** Maps a weak criterion to a recommended prompt target. */
export const CRITERION_TARGETS: Record<string, { task_type: "email" | "discussion"; hint: string }> = {
  "Task completion": {
    task_type: "email",
    hint: "an email with three clearly distinct instructions, including one requiring a specific detail",
  },
  "Social conventions": {
    task_type: "email",
    hint: "an email to a professor or the dean's office that requires a polite, formal register",
  },
  Organization: {
    task_type: "email",
    hint: "an email with a multi-part request that needs clear paragraphing and an early purpose statement",
  },
  "Language use": {
    task_type: "discussion",
    hint: "a discussion requiring precise vocabulary and varied sentence structure",
  },
  "Position and support": {
    task_type: "discussion",
    hint: "a discussion with a clear either/or question that demands two concrete reasons",
  },
  "Engagement with peers": {
    task_type: "discussion",
    hint: "a discussion with two strongly opposed classmate posts to respond to directly",
  },
  Elaboration: {
    task_type: "discussion",
    hint: "a discussion with an open-ended question that invites concrete examples and extensions",
  },
};

export const MIXED_SESSION_QUEUE = ["email", "discussion", "email", "discussion", "email"] as const;

export { EMAIL_CATEGORIES, DISCUSSION_TOPICS };

import {
  bandFromPercent,
  comparableScoreFromBand,
  EXAM_DISCLAIMER,
  BLUEPRINT_VERSION,
  overallBandFromSections,
  EXAM_SECTION_ORDER,
} from "./exam-blueprint";
import type { ExamForm } from "./exam-form";
import { ctwKey } from "./exam-form";
import type {
  ExamItemRecord,
  ExamMode,
  ExamResult,
  ExamSectionId,
  ExamTaskType,
  ModuleBreakdown,
  SectionResult,
  SpeakingExamRecord,
  SpeakingItemFeedback,
  WritingExamRecord,
} from "./exam-types";
import type { CompleteWordsBlank } from "./reading-bank";
import type { BuildSentenceItem } from "./build-sentence-bank";
import type { InterviewSet, ListenRepeatItem } from "./speaking-bank";
import { evaluateSpeakingItem } from "./speaking-rater";
import { shuffleBySeed } from "./seeded";
import type { DiscussionPrompt, EmailPrompt } from "./types";
import { countWords } from "./words";

/**
 * Deterministic scoring for the offline 2026 TOEFL iBT practice exam.
 *
 * Reading / Listening / Build-a-Sentence are machine-scored, exactly like the
 * official test. The Email and Academic Discussion are graded separately (via
 * /api/grade, AI when configured, built-in otherwise). Speaking is scored from
 * transcripts with the offline speaking rater, never from audio.
 *
 * Section percentages map to 1–6 half-bands through a demanding PRACTICE
 * table (see exam-blueprint.ts); these are estimates, not official scores.
 */

/* ------------------------------------------------------------------ */
/* Answer normalization                                                 */
/* ------------------------------------------------------------------ */

/** Lowercase letters only: students may type just the missing letters or the whole word. */
export function normalizeCtWTyped(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z]/g, "");
}

/** Missing letters after the printed prefix, or null if the bank is malformed. */
export function blankSuffix(blank: Pick<CompleteWordsBlank, "prefix" | "answer">): string | null {
  const prefix = blank.prefix.toLowerCase();
  const answer = blank.answer.toLowerCase();
  if (!prefix || !answer || !answer.startsWith(prefix) || prefix.length === answer.length) return null;
  return answer.slice(prefix.length);
}

/**
 * True when the typed text completes the blank. Accepts:
 * - just the missing letters (e.g. "ension"), in any case, ignoring spaces/punctuation
 * - the complete word (e.g. "extension")
 * - the prefix plus the missing letters (e.g. "ext" + "ension")
 */
export function isCompleteWordCorrect(
  blank: Pick<CompleteWordsBlank, "prefix" | "answer">,
  rawTyped: string,
): boolean {
  const typed = normalizeCtWTyped(rawTyped);
  const prefix = blank.prefix.toLowerCase().replace(/[^a-z]/g, "");
  const answer = blank.answer.toLowerCase().replace(/[^a-z]/g, "");
  const suffix = blankSuffix(blank);
  if (!typed || !suffix) return false;
  return typed === suffix || typed === answer || `${prefix}${typed}` === answer;
}

function parseOptionIndex(raw: string | number | undefined): number | null {
  if (typeof raw === "number") return Number.isInteger(raw) && raw >= 0 ? raw : null;
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/** Case and whitespace insensitive comparison for token sequences. */
function normalizeToken(token: string): string {
  return token.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isBuildSentenceCorrect(item: BuildSentenceItem, selected: readonly string[] | undefined): boolean {
  if (!selected) return false;
  const expected = item.answer.map(normalizeToken);
  const got = selected.map(normalizeToken);
  if (expected.length !== got.length) return false;
  return expected.every((token, i) => token === got[i]);
}

/**
 * Deterministic scrambled display order for one Build a Sentence item.
 * Uses only the supplied seed, so the word bank stays stable across a refresh
 * and matches the saved answer. Never returns the correct order when the item
 * has two or more tokens.
 */
export function scrambleSentenceTokens(
  item: Pick<BuildSentenceItem, "id" | "answer">,
  seed: string | number,
): string[] {
  const answer = [...item.answer];
  if (answer.length <= 1) return answer;
  const base = `${seed}:${item.id}:build`;
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = shuffleBySeed(answer, `${base}:${attempt}`);
    if (candidate.some((token, index) => token !== answer[index])) return candidate;
  }
  // Unreachable in practice for multi-token items; rotate as a last resort.
  return [...answer.slice(1), answer[0]!];
}

/* ------------------------------------------------------------------ */
/* Internal accumulation helpers                                        */
/* ------------------------------------------------------------------ */

interface ModuleAcc {
  earned: number;
  possible: number;
  itemsCorrect: number;
  itemsTotal: number;
}

function makeAccumulator(order: readonly { task_type: ExamTaskType; label: string }[]) {
  const acc = new Map<ExamTaskType, ModuleAcc>();
  for (const { task_type } of order) {
    acc.set(task_type, { earned: 0, possible: 0, itemsCorrect: 0, itemsTotal: 0 });
  }
  return {
    add(task_type: ExamTaskType, earned: number, possible: number, correct?: boolean) {
      const entry = acc.get(task_type);
      if (!entry) return;
      entry.earned += earned;
      entry.possible += possible;
      if (correct !== undefined) {
        entry.itemsTotal += 1;
        if (correct) entry.itemsCorrect += 1;
      }
    },
    breakdown(order: readonly { task_type: ExamTaskType; label: string }[]): ModuleBreakdown[] {
      return order.map(({ task_type, label }) => {
        const entry = acc.get(task_type)!;
        return {
          task_type,
          label,
          earned: entry.earned,
          possible: entry.possible,
          items_correct: entry.itemsCorrect,
          items_total: entry.itemsTotal,
        };
      });
    },
  };
}

function percentOf(raw: number, maxRaw: number): number {
  if (maxRaw <= 0) return 0;
  return Math.max(0, Math.min(100, (raw / maxRaw) * 100));
}

/* ------------------------------------------------------------------ */
/* Reading                                                              */
/* ------------------------------------------------------------------ */

const READING_MODULES = [
  { task_type: "complete_words", label: "Complete the Words" },
  { task_type: "daily_life", label: "Read in Daily Life" },
  { task_type: "academic_passage", label: "Read an Academic Passage" },
] as const satisfies readonly { task_type: ExamTaskType; label: string }[];

export function scoreReading(
  form: ExamForm,
  answers: Record<string, string>,
  timeUsedSeconds: number,
): SectionResult {
  const acc = makeAccumulator(READING_MODULES);
  const items: ExamItemRecord[] = [];

  for (const passage of form.reading.complete_words) {
    passage.blanks.forEach((blank, index) => {
      const key = ctwKey(passage.id, blank.id);
      const typed = (answers[key] ?? "").trim();
      const correct = isCompleteWordCorrect(blank, typed);
      const suffix = blankSuffix(blank) ?? blank.answer;
      items.push({
        id: key,
        task_type: "complete_words",
        module: "Complete the Words",
        stimulus_id: passage.id,
        stimulus_title: passage.title,
        item_label: `Blank ${index + 1}`,
        prompt: `Complete the word beginning with "${blank.prefix}" in "${passage.title}".`,
        user_response: typed || "(no answer)",
        expected_response: blank.answer,
        correct,
        explanation: `The sentence needs "${blank.answer}". The printed letters are "${blank.prefix}", so the missing letters are "${suffix}".`,
        skill: "Vocabulary and word form in context",
      });
      acc.add("complete_words", correct ? 1 : 0, 1, correct);
    });
  }

  const addMcqGroup = (
    task_type: "daily_life" | "academic_passage",
    module: string,
    stimulusId: string,
    stimulusTitle: string,
    questions: { id: string; prompt: string; options: string[]; answer: number; explanation: string; skill: string }[],
  ) => {
    questions.forEach((q, index) => {
      const pick = parseOptionIndex(answers[q.id]);
      const correct = pick === q.answer;
      items.push({
        id: q.id,
        task_type,
        module,
        stimulus_id: stimulusId,
        stimulus_title: stimulusTitle,
        item_label: `Question ${index + 1}`,
        prompt: q.prompt,
        user_response: pick !== null && pick < q.options.length ? q.options[pick]! : "(no answer)",
        expected_response: q.options[q.answer]!,
        correct,
        explanation: q.explanation,
        skill: q.skill,
      });
      acc.add(task_type, correct ? 1 : 0, 1, correct);
    });
  };

  for (const set of form.reading.daily_life) {
    addMcqGroup("daily_life", "Read in Daily Life", set.id, set.title, set.questions);
  }
  for (const passage of form.reading.academic) {
    addMcqGroup("academic_passage", "Read an Academic Passage", passage.id, passage.title, passage.questions);
  }

  const raw = items.filter((item) => item.correct).length;
  const maxRaw = items.length;
  const percent = percentOf(raw, maxRaw);
  return {
    section: "reading",
    label: "Reading",
    raw,
    max_raw: maxRaw,
    blueprint_max_raw: 50,
    percent,
    band: bandFromPercent(percent),
    breakdown: acc.breakdown(READING_MODULES),
    items,
    time_used_seconds: Math.max(0, Math.round(timeUsedSeconds)),
  };
}

/* ------------------------------------------------------------------ */
/* Listening                                                            */
/* ------------------------------------------------------------------ */

const LISTENING_MODULES = [
  { task_type: "choose_response", label: "Listen and Choose a Response" },
  { task_type: "conversation", label: "Listen to a Conversation" },
  { task_type: "announcement", label: "Listen to an Announcement" },
  { task_type: "academic_talk", label: "Listen to an Academic Talk" },
] as const satisfies readonly { task_type: ExamTaskType; label: string }[];

export function scoreListening(
  form: ExamForm,
  answers: Record<string, number>,
  timeUsedSeconds: number,
): SectionResult {
  const acc = makeAccumulator(LISTENING_MODULES);
  const items: ExamItemRecord[] = [];

  form.listening.choose_response.forEach((item, index) => {
    const pick = parseOptionIndex(answers[item.id]);
    const correct = pick === item.answer;
    items.push({
      id: item.id,
      task_type: "choose_response",
      module: "Listen and Choose a Response",
      stimulus_id: item.id,
      stimulus_title: item.context,
      item_label: `Question ${index + 1}`,
      prompt: item.prompt,
      user_response: pick !== null && pick < item.options.length ? item.options[pick]! : "(no answer)",
      expected_response: item.options[item.answer]!,
      correct,
      explanation: item.explanation,
      skill: "Pragmatic understanding: choose the logical response",
    });
    acc.add("choose_response", correct ? 1 : 0, 1, correct);
  });

  const addSetQuestions = (
    task_type: "conversation" | "announcement" | "academic_talk",
    module: string,
    stimulusId: string,
    stimulusTitle: string,
    questions: { id: string; prompt: string; options: string[]; answer: number; explanation: string; skill: string }[],
  ) => {
    questions.forEach((q, index) => {
      const pick = parseOptionIndex(answers[q.id]);
      const correct = pick === q.answer;
      items.push({
        id: q.id,
        task_type,
        module,
        stimulus_id: stimulusId,
        stimulus_title: stimulusTitle,
        item_label: `Question ${index + 1}`,
        prompt: q.prompt,
        user_response: pick !== null && pick < q.options.length ? q.options[pick]! : "(no answer)",
        expected_response: q.options[q.answer]!,
        correct,
        explanation: q.explanation,
        skill: q.skill,
      });
      acc.add(task_type, correct ? 1 : 0, 1, correct);
    });
  };

  for (const set of form.listening.conversations) {
    addSetQuestions("conversation", "Listen to a Conversation", set.id, set.title, set.questions);
  }
  for (const set of form.listening.announcements) {
    addSetQuestions("announcement", "Listen to an Announcement", set.id, set.title, set.questions);
  }
  for (const set of form.listening.talks) {
    addSetQuestions("academic_talk", "Listen to an Academic Talk", set.id, set.title, set.questions);
  }

  const raw = items.filter((item) => item.correct).length;
  const maxRaw = items.length;
  const percent = percentOf(raw, maxRaw);
  return {
    section: "listening",
    label: "Listening",
    raw,
    max_raw: maxRaw,
    blueprint_max_raw: 47,
    percent,
    band: bandFromPercent(percent),
    breakdown: acc.breakdown(LISTENING_MODULES),
    items,
    time_used_seconds: Math.max(0, Math.round(timeUsedSeconds)),
  };
}

/* ------------------------------------------------------------------ */
/* Writing                                                              */
/* ------------------------------------------------------------------ */

export interface WritingSectionInput {
  build: BuildSentenceItem[];
  buildAnswers: Record<string, string[]>;
  email: { prompt: EmailPrompt; response: string; feedback: WritingExamRecord["feedback"]; time_used_seconds: number; time_limit_seconds: number };
  discussion: { prompt: DiscussionPrompt; response: string; feedback: WritingExamRecord["feedback"]; time_used_seconds: number; time_limit_seconds: number };
  timeUsedSeconds: number;
}

export function scoreWriting(input: WritingSectionInput): SectionResult {
  const { build, buildAnswers, email, discussion } = input;

  let buildCorrect = 0;
  const items: ExamItemRecord[] = build.map((item, index) => {
    const selected = buildAnswers[item.id];
    const correct = isBuildSentenceCorrect(item, selected);
    if (correct) buildCorrect += 1;
    return {
      id: item.id,
      task_type: "build_sentence",
      module: "Build a Sentence",
      stimulus_id: item.id,
      stimulus_title: item.skill,
      item_label: `Sentence ${index + 1}`,
      prompt: `Arrange the words and phrases into one complete, grammatical sentence. (${item.skill})`,
      user_response: selected && selected.length > 0 ? selected.join(" ") : "(no answer)",
      expected_response: item.answer.join(" "),
      correct,
      explanation: item.explanation,
      skill: item.skill,
    };
  });

  const emailRecord: WritingExamRecord = {
    task_type: "email",
    prompt: email.prompt,
    response: email.response.trim(),
    feedback: email.feedback,
    time_used_seconds: Math.max(0, Math.round(email.time_used_seconds)),
    time_limit_seconds: email.time_limit_seconds,
    word_count: countWords(email.response),
  };
  const discussionRecord: WritingExamRecord = {
    task_type: "discussion",
    prompt: discussion.prompt,
    response: discussion.response.trim(),
    feedback: discussion.feedback,
    time_used_seconds: Math.max(0, Math.round(discussion.time_used_seconds)),
    time_limit_seconds: discussion.time_limit_seconds,
    word_count: countWords(discussion.response),
  };

  const emailScore = email.feedback.score;
  const discussionScore = discussion.feedback.score;
  const raw = buildCorrect + emailScore + discussionScore;
  const maxRaw = build.length + 10; // build items (1 pt each) + email (5) + discussion (5)
  const percent = percentOf(raw, maxRaw);

  const breakdown: ModuleBreakdown[] = [
    {
      task_type: "build_sentence",
      label: "Build a Sentence",
      earned: buildCorrect,
      possible: build.length,
      items_correct: buildCorrect,
      items_total: build.length,
    },
    {
      task_type: "email",
      label: "Write an Email",
      earned: emailScore,
      possible: 5,
    },
    {
      task_type: "discussion",
      label: "Write for an Academic Discussion",
      earned: discussionScore,
      possible: 5,
    },
  ];

  return {
    section: "writing",
    label: "Writing",
    raw,
    max_raw: maxRaw,
    blueprint_max_raw: 20,
    percent,
    band: bandFromPercent(percent),
    breakdown,
    items,
    writing: { email: emailRecord, discussion: discussionRecord },
    time_used_seconds: Math.max(0, Math.round(input.timeUsedSeconds)),
  };
}

/* ------------------------------------------------------------------ */
/* Speaking                                                             */
/* ------------------------------------------------------------------ */

/** Keys used to address speaking answers / records. */
export function repeatKey(item: Pick<ListenRepeatItem, "id">): string {
  return `repeat:${item.id}`;
}
export function interviewKey(question: { id: string }): string {
  return `interview:${question.id}`;
}

export interface SpeakingSectionInput {
  listenRepeat: ListenRepeatItem[];
  interview: InterviewSet;
  answers: Record<string, { transcript: string; duration_seconds: number }>;
  timeUsedSeconds: number;
}

/**
 * Builds one record per speaking item. A missing or empty transcript is marked
 * `scored: false` and excluded from the section's raw maximum, so technical
 * problems (no microphone) do not silently count as zero-point answers.
 */
export function buildSpeakingRecords(input: SpeakingSectionInput): SpeakingExamRecord[] {
  const records: SpeakingExamRecord[] = [];

  input.listenRepeat.forEach((item, index) => {
    const key = repeatKey(item);
    const answer = input.answers[key];
    const transcript = (answer?.transcript ?? "").trim();
    const duration = Math.max(0, Number(answer?.duration_seconds ?? 0));
    const feedback = evaluateSpeakingItem({
      task_type: "listen_repeat",
      prompt: item.text,
      transcript,
      duration_seconds: duration,
      model_answer: item.text,
    });
    records.push({
      item_id: key,
      task_type: "listen_repeat",
      label: `Listen and Repeat ${index + 1}`,
      prompt: item.text,
      transcript,
      duration_seconds: duration,
      scored: transcript.length > 0,
      score: feedback.score,
      max_score: 5,
      feedback,
    });
  });

  input.interview.questions.forEach((q, index) => {
    const key = interviewKey(q);
    const answer = input.answers[key];
    const transcript = (answer?.transcript ?? "").trim();
    const duration = Math.max(0, Number(answer?.duration_seconds ?? 0));
    const feedback = evaluateSpeakingItem({
      task_type: "interview",
      prompt: q.question,
      hint: q.hint,
      keywords: q.keywords,
      transcript,
      duration_seconds: duration,
      model_answer: q.model_answer,
    });
    records.push({
      item_id: key,
      task_type: "interview",
      label: `Take an Interview — Question ${index + 1}`,
      prompt: q.question,
      context: input.interview.scenario,
      transcript,
      duration_seconds: duration,
      scored: transcript.length > 0,
      score: feedback.score,
      max_score: 5,
      feedback,
    });
  });

  return records;
}

export function scoreSpeaking(records: SpeakingExamRecord[], timeUsedSeconds: number): SectionResult {
  const scored = records.filter((r) => r.scored);
  const raw = scored.reduce((sum, r) => sum + r.score, 0);
  const maxRaw = scored.length * 5;
  const percent = maxRaw > 0 ? percentOf(raw, maxRaw) : 0;

  const accumulate = (task_type: "listen_repeat" | "interview", label: string): ModuleBreakdown => {
    const list = records.filter((r) => r.task_type === task_type && r.scored);
    return {
      task_type,
      label,
      earned: list.reduce((sum, r) => sum + r.score, 0),
      possible: list.length * 5,
    };
  };

  const unscored = records.length - scored.length;

  return {
    section: "speaking",
    label: "Speaking",
    raw,
    max_raw: maxRaw,
    blueprint_max_raw: 55,
    percent,
    // With no evidence at all, the band stays at the floor (1).
    band: bandFromPercent(percent),
    breakdown: [
      accumulate("listen_repeat", "Listen and Repeat"),
      accumulate("interview", "Take an Interview"),
    ],
    items: [],
    speaking_items: records,
    time_used_seconds: Math.max(0, Math.round(timeUsedSeconds)),
    unscored_count: unscored,
  };
}

/* ------------------------------------------------------------------ */
/* Final result                                                         */
/* ------------------------------------------------------------------ */

export interface FinalizeExamResultInput {
  id: string;
  created_at: string;
  seed: number;
  mode: ExamMode;
  section_only?: ExamSectionId;
  sections: SectionResult[];
  elapsed_seconds: number;
}

/** Orders sections, computes the overall half-band and the 0–120 approximation. */
export function finalizeExamResult(input: FinalizeExamResultInput): ExamResult {
  const ordered = EXAM_SECTION_ORDER.map((id) => input.sections.find((s) => s.section === id)).filter(
    (s): s is SectionResult => Boolean(s),
  );
  const sections =
    input.mode === "section" && input.section_only
      ? ordered.filter((s) => s.section === input.section_only)
      : ordered;
  const overallBand = overallBandFromSections(sections.map((s) => s.band));
  const comparable = comparableScoreFromBand(overallBand);

  return {
    id: input.id,
    created_at: input.created_at,
    seed: input.seed,
    mode: input.mode,
    section_only: input.section_only,
    sections,
    overall_band: overallBand,
    comparable_score: comparable,
    elapsed_seconds: Math.max(0, Math.round(input.elapsed_seconds)),
    blueprint_version: BLUEPRINT_VERSION,
    disclaimer: EXAM_DISCLAIMER,
  };
}

/** Convenience wrapper used by the speaking section: evaluate all items and score the section. */
export function scoreSpeakingFromAnswers(
  listenRepeat: ListenRepeatItem[],
  interview: InterviewSet,
  answers: Record<string, { transcript: string; duration_seconds: number }>,
  timeUsedSeconds: number,
): { records: SpeakingExamRecord[]; result: SectionResult } {
  const records = buildSpeakingRecords({ listenRepeat, interview, answers, timeUsedSeconds });
  return { records, result: scoreSpeaking(records, timeUsedSeconds) };
}

export type { SpeakingItemFeedback };

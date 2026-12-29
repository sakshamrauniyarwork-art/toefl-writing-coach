import { EXAM_SECTION_ORDER } from "./exam-blueprint";
import type {
  ActiveExamSession,
  ExamMode,
  ExamSectionId,
  SectionResult,
  WritingPart,
} from "./exam-types";

/**
 * Persistence for the in-progress exam. The active session lives under its own
 * localStorage key so a refresh resumes exactly where the student was. Nothing
 * here stores audio; only typed answers, transcripts, and progress.
 */

export const ACTIVE_EXAM_KEY = "toefl-coach:exam-active:v1";

const SECTIONS: readonly ExamSectionId[] = EXAM_SECTION_ORDER;
const WRITING_PARTS: readonly WritingPart[] = ["build", "email", "discussion"];

function isSection(value: unknown): value is ExamSectionId {
  return typeof value === "string" && (SECTIONS as readonly string[]).includes(value);
}

function isWritingPart(value: unknown): value is WritingPart {
  return typeof value === "string" && (WRITING_PARTS as readonly string[]).includes(value);
}

export interface NewExamOptions {
  seed: number;
  mode: ExamMode;
  sectionOnly?: ExamSectionId;
  untimed: boolean;
}

export function newActiveExamSession(options: NewExamOptions): ActiveExamSession {
  const section =
    options.mode === "section" && options.sectionOnly ? options.sectionOnly : EXAM_SECTION_ORDER[0]!;
  return {
    version: 1,
    seed: Math.floor(Math.abs(options.seed)) >>> 0,
    mode: options.mode,
    section_only: options.mode === "section" ? section : undefined,
    untimed: options.untimed,
    current_section: section,
    section_started_at: null,
    completed: [],
    reading_answers: {},
    listening_answers: {},
    listening_played: {},
    build_answers: {},
    writing: {
      part: "build",
      part_started_at: null,
      part_elapsed_seconds: { build: 0, email: 0, discussion: 0 },
      email_response: "",
      discussion_response: "",
    },
    speaking_answers: {},
  };
}

/** Defensive normalization for data read back from localStorage. */
export function normalizeActiveExamSession(raw: unknown): ActiveExamSession | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;
  if (typeof obj.seed !== "number" || !Number.isFinite(obj.seed)) return null;
  const mode: ExamMode = obj.mode === "section" ? "section" : "full";
  const sectionOnly = isSection(obj.section_only) ? obj.section_only : undefined;
  const current = isSection(obj.current_section)
    ? obj.current_section
    : mode === "section" && sectionOnly
      ? sectionOnly
      : "reading";

  const completed = Array.isArray(obj.completed)
    ? (obj.completed as SectionResult[]).filter(
        (s) => s && typeof s === "object" && isSection((s as SectionResult).section),
      )
    : [];

  const readingAnswers =
    obj.reading_answers && typeof obj.reading_answers === "object"
      ? Object.fromEntries(
          Object.entries(obj.reading_answers as Record<string, unknown>).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      : {};

  const listeningAnswers: Record<string, number> = {};
  if (obj.listening_answers && typeof obj.listening_answers === "object") {
    for (const [k, v] of Object.entries(obj.listening_answers as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isInteger(v) && v >= 0) listeningAnswers[k] = v;
    }
  }

  const listeningPlayed: Record<string, true> = {};
  if (obj.listening_played && typeof obj.listening_played === "object") {
    for (const [k, v] of Object.entries(obj.listening_played as Record<string, unknown>)) {
      if (v === true) listeningPlayed[k] = true;
    }
  }

  const buildAnswers: Record<string, string[]> = {};
  if (obj.build_answers && typeof obj.build_answers === "object") {
    for (const [k, v] of Object.entries(obj.build_answers as Record<string, unknown>)) {
      if (Array.isArray(v) && v.every((t) => typeof t === "string")) buildAnswers[k] = v as string[];
    }
  }

  const rawWriting = (obj.writing && typeof obj.writing === "object" ? obj.writing : {}) as Record<string, unknown>;
  const rawElapsed = (
    rawWriting.part_elapsed_seconds && typeof rawWriting.part_elapsed_seconds === "object"
      ? rawWriting.part_elapsed_seconds
      : {}
  ) as Record<string, unknown>;
  const elapsedNumber = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

  const speakingAnswers: ActiveExamSession["speaking_answers"] = {};
  if (obj.speaking_answers && typeof obj.speaking_answers === "object") {
    for (const [k, v] of Object.entries(obj.speaking_answers as Record<string, unknown>)) {
      if (v && typeof v === "object") {
        const entry = v as Record<string, unknown>;
        speakingAnswers[k] = {
          transcript: typeof entry.transcript === "string" ? entry.transcript : "",
          duration_seconds: elapsedNumber(entry.duration_seconds),
        };
      }
    }
  }

  return {
    version: 1,
    seed: Math.floor(Math.abs(obj.seed)) >>> 0,
    mode,
    section_only: mode === "section" ? sectionOnly ?? current : undefined,
    untimed: obj.untimed === true,
    current_section: current,
    section_started_at:
      typeof obj.section_started_at === "number" && Number.isFinite(obj.section_started_at)
        ? obj.section_started_at
        : null,
    completed,
    reading_answers: readingAnswers,
    listening_answers: listeningAnswers,
    listening_played: listeningPlayed,
    build_answers: buildAnswers,
    writing: {
      part: isWritingPart(rawWriting.part) ? rawWriting.part : "build",
      part_started_at:
        typeof rawWriting.part_started_at === "number" && Number.isFinite(rawWriting.part_started_at)
          ? rawWriting.part_started_at
          : null,
      part_elapsed_seconds: {
        build: elapsedNumber(rawElapsed.build),
        email: elapsedNumber(rawElapsed.email),
        discussion: elapsedNumber(rawElapsed.discussion),
      },
      email_response: typeof rawWriting.email_response === "string" ? rawWriting.email_response : "",
      discussion_response:
        typeof rawWriting.discussion_response === "string" ? rawWriting.discussion_response : "",
    },
    speaking_answers: speakingAnswers,
  };
}

export function loadActiveExamSession(): ActiveExamSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_EXAM_KEY);
    if (!raw) return null;
    return normalizeActiveExamSession(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveActiveExamSession(session: ActiveExamSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_EXAM_KEY, JSON.stringify(session));
  } catch {
    // Storage full or blocked: the run keeps working in memory.
  }
}

export function clearActiveExamSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ACTIVE_EXAM_KEY);
  } catch {
    // ignore
  }
}

/* ------------------------------------------------------------------ */
/* Writing section part timing                                         */
/* ------------------------------------------------------------------ */

export type WritingState = ActiveExamSession["writing"];

/** Seconds spent in `part`: historical time if finished, live time if current. */
export function writingPartElapsed(writing: WritingState, part: WritingPart, now: number): number {
  const stored = Math.max(0, Math.floor(writing.part_elapsed_seconds[part] ?? 0));
  if (writing.part !== part) return stored;
  if (writing.part_started_at == null) return stored;
  const live = Math.max(0, Math.floor((now - writing.part_started_at) / 1000));
  return stored + live;
}

/**
 * Seconds to report for the writing tasks when the section is submitted.
 * Time in a part that was never reached counts as zero.
 */
export function writingTaskTimesUsed(writing: WritingState, now: number): { email: number; discussion: number } {
  const email = writingPartElapsed(writing, "email", now);
  const discussion = writingPartElapsed(writing, "discussion", now);
  return {
    email: writing.part === "build" ? 0 : email,
    discussion: writing.part === "build" || writing.part === "email" ? 0 : discussion,
  };
}

/**
 * Moves forward to the next writing part, banking the seconds actually spent
 * in the current one. Going backwards is not supported (the real Writing
 * section is sequential). Returns the same object if `to` is not later.
 */
export function advanceWritingPart(writing: WritingState, to: WritingPart, now: number): WritingState {
  const order: WritingPart[] = ["build", "email", "discussion"];
  const fromIndex = order.indexOf(writing.part);
  const toIndex = order.indexOf(to);
  if (toIndex <= fromIndex) return writing;
  const elapsed = writingPartElapsed(writing, writing.part, now);
  return {
    ...writing,
    part: to,
    part_started_at: now,
    part_elapsed_seconds: {
      ...writing.part_elapsed_seconds,
      [writing.part]: elapsed,
    },
  };
}

/** Next part whose per-task time budget has run out, or null when none has. */
export function writingPartBudgetOverrun(
  writing: WritingState,
  now: number,
  budgets: Record<WritingPart, number>,
): WritingPart | null {
  if (writing.part === "build" && writingPartElapsed(writing, "build", now) >= budgets.build) {
    return "email";
  }
  if (writing.part === "email" && writingPartElapsed(writing, "email", now) >= budgets.email) {
    return "discussion";
  }
  return null;
}

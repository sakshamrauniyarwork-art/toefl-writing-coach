import type { DiscussionPrompt, EmailPrompt } from "./types";
import { PRACTICE_PICK_COUNTS } from "./exam-blueprint";
import {
  ACADEMIC_PASSAGE_BANK,
  COMPLETE_WORDS_BANK,
  DAILY_LIFE_BANK,
  type AcademicPassage,
  type CompleteWordsPassage,
  type DailyLifeSet,
} from "./reading-bank";
import {
  ACADEMIC_TALK_BANK,
  ANNOUNCEMENT_BANK,
  CHOOSE_RESPONSE_BANK,
  CONVERSATION_BANK,
  type AcademicTalkSet,
  type AnnouncementSet,
  type ChooseResponseItem,
  type ConversationSet,
} from "./listening-bank";
import { BUILD_SENTENCE_BANK, type BuildSentenceItem } from "./build-sentence-bank";
import {
  INTERVIEW_SET_BANK,
  LISTEN_REPEAT_BANK,
  type InterviewSet,
  type ListenRepeatItem,
} from "./speaking-bank";
import { DISCUSSION_PROMPT_BANK, EMAIL_PROMPT_BANK } from "./fallback-prompts";
import { pickBySeed } from "./seeded";

/**
 * Assembles one deterministic practice exam form from the original banks.
 *
 * Every seed produces the same form, so the in-progress exam only has to store
 * the seed and the student's answers; a page refresh rebuilds the exact same
 * questions. Picks follow PRACTICE_PICK_COUNTS and total 50 / 47 / 12 / 11
 * items, matching the official 2026 blueprint.
 */

export interface ExamForm {
  seed: number;
  reading: {
    complete_words: CompleteWordsPassage[];
    daily_life: DailyLifeSet[];
    academic: AcademicPassage[];
  };
  listening: {
    choose_response: ChooseResponseItem[];
    conversations: ConversationSet[];
    announcements: AnnouncementSet[];
    talks: AcademicTalkSet[];
  };
  writing: {
    build: BuildSentenceItem[];
    email: EmailPrompt;
    discussion: DiscussionPrompt;
  };
  speaking: {
    listen_repeat: ListenRepeatItem[];
    interview: InterviewSet;
  };
}

export interface ExamFormCounts {
  reading: {
    total: number;
    complete_words: number;
    daily_life: number;
    academic: number;
  };
  listening: {
    total: number;
    choose_response: number;
    conversation: number;
    announcement: number;
    academic_talk: number;
  };
  writing: {
    total: number;
    build_sentence: number;
    email: number;
    discussion: number;
  };
  speaking: {
    total: number;
    listen_repeat: number;
    interview: number;
  };
}

export function buildExamForm(rawSeed: number): ExamForm {
  const seed = Math.abs(Math.floor(Number.isFinite(rawSeed) ? rawSeed : 1)) >>> 0;
  const key = (part: string) => `${seed}:${part}`;
  const rc = PRACTICE_PICK_COUNTS.reading;
  const lc = PRACTICE_PICK_COUNTS.listening;
  const wc = PRACTICE_PICK_COUNTS.writing;
  const sc = PRACTICE_PICK_COUNTS.speaking;

  const discussionPrompts = DISCUSSION_PROMPT_BANK.map((entry) => entry.prompt);

  const email = pickBySeed(EMAIL_PROMPT_BANK, 1, key("w:email"))[0];
  const discussion = pickBySeed(discussionPrompts, 1, key("w:discussion"))[0];
  const interview = pickBySeed(INTERVIEW_SET_BANK, sc.interviews, key("s:interview"))[0];
  if (!email || !discussion || !interview) {
    throw new Error("Exam bank is missing a required Writing or Speaking set.");
  }

  return {
    seed,
    reading: {
      complete_words: pickBySeed(COMPLETE_WORDS_BANK, rc.complete_words_passages, key("r:complete-words")),
      daily_life: pickBySeed(DAILY_LIFE_BANK, rc.daily_life_sets, key("r:daily-life")),
      academic: pickBySeed(ACADEMIC_PASSAGE_BANK, rc.academic_passages, key("r:academic")),
    },
    listening: {
      choose_response: pickBySeed(CHOOSE_RESPONSE_BANK, lc.choose_response, key("l:choose-response")),
      conversations: pickBySeed(CONVERSATION_BANK, lc.conversations, key("l:conversations")),
      announcements: pickBySeed(ANNOUNCEMENT_BANK, lc.announcements, key("l:announcements")),
      talks: pickBySeed(ACADEMIC_TALK_BANK, lc.talks, key("l:talks")),
    },
    writing: {
      build: pickBySeed(BUILD_SENTENCE_BANK, wc.build_sentences, key("w:build")),
      email,
      discussion,
    },
    speaking: {
      listen_repeat: pickBySeed(LISTEN_REPEAT_BANK, sc.listen_repeat, key("s:listen-repeat")),
      interview,
    },
  };
}

/** Item counts by section and task for a built form. */
export function formCounts(form: ExamForm): ExamFormCounts {
  const cw = form.reading.complete_words.reduce((sum, p) => sum + p.blanks.length, 0);
  const dl = form.reading.daily_life.reduce((sum, s) => sum + s.questions.length, 0);
  const ap = form.reading.academic.reduce((sum, p) => sum + p.questions.length, 0);

  const cr = form.listening.choose_response.length;
  const conv = form.listening.conversations.reduce((sum, s) => sum + s.questions.length, 0);
  const ann = form.listening.announcements.reduce((sum, s) => sum + s.questions.length, 0);
  const talk = form.listening.talks.reduce((sum, s) => sum + s.questions.length, 0);

  const build = form.writing.build.length;
  const repeat = form.speaking.listen_repeat.length;
  const interview = form.speaking.interview.questions.length;

  return {
    reading: {
      total: cw + dl + ap,
      complete_words: cw,
      daily_life: dl,
      academic: ap,
    },
    listening: {
      total: cr + conv + ann + talk,
      choose_response: cr,
      conversation: conv,
      announcement: ann,
      academic_talk: talk,
    },
    writing: {
      total: build + 1 + 1,
      build_sentence: build,
      email: 1,
      discussion: 1,
    },
    speaking: {
      total: repeat + interview,
      listen_repeat: repeat,
      interview,
    },
  };
}

/** Reading Complete-the-Words answer key for one blank. */
export function ctwKey(passageId: string, blankId: string): string {
  return `cw:${passageId}:${blankId}`;
}

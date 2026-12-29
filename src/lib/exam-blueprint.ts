import type { ExamSectionId, ExamTaskType } from "./exam-types";

/**
 * 2026 TOEFL iBT structure, timing, and practice score conversion.
 *
 * Official facts (retrieved 2026-12-26 from ETS):
 * - https://www.ets.org/toefl/test-takers/ibt/about/content.html
 * - https://www.ets.org/content/dam/ets-org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf
 *
 * Reading: 50 items / ~30 min — Complete the Words (30), Read in Daily Life
 *   (5–15), Read an Academic Passage (5–15).
 * Listening: 47 items / ~29 min — Listen and Choose a Response (15–19),
 *   Listen to a Conversation (10), Listen to an Announcement (6–10),
 *   Listen to an Academic Talk (8–16).
 * Writing: 12 items / ~23 min — Build a Sentence (10, 1 pt each),
 *   Write an Email (1, max 5), Write for an Academic Discussion (1, max 5).
 * Speaking: 11 items / ~8 min — Listen and Repeat (7), Take an Interview (4),
 *   each max 5.
 * Sections report on a 1–6 scale; overall is the average of the four section
 * scores rounded to the nearest half band. A comparable 0–120 overall score is
 * reported during the two-year transition.
 *
 * The band conversion and 0–120 approximation below are PRACTICE ESTIMATES,
 * not official ETS conversions. The app never claims an official score.
 */

export const BLUEPRINT_VERSION = "2026.1";
export const EXAM_DISCLAIMER = "Practice estimate, not an official ETS score." as const;

export const EXAM_SECTION_ORDER: readonly ExamSectionId[] = [
  "reading",
  "listening",
  "writing",
  "speaking",
] as const;

export const SECTION_SECONDS: Record<ExamSectionId, number> = {
  reading: 30 * 60,
  listening: 29 * 60,
  writing: 23 * 60,
  speaking: 8 * 60,
};

/** Total base time across the four sections (official content page values). */
export const FULL_EXAM_BASE_SECONDS =
  SECTION_SECONDS.reading + SECTION_SECONDS.listening + SECTION_SECONDS.writing + SECTION_SECONDS.speaking;

export const WRITING_PART_SECONDS = {
  build: 6 * 60,
  email: 7 * 60,
  discussion: 10 * 60,
} as const;

export const SPEAKING_TIMING = {
  listen_repeat_response_seconds: 25,
  interview_prep_seconds: 10,
  interview_response_seconds: 45,
} as const;

export const SECTION_ITEM_COUNTS: Record<ExamSectionId, number> = {
  reading: 50,
  listening: 47,
  writing: 12,
  speaking: 11,
};

export interface ModuleSpec {
  task_type: ExamTaskType;
  label: string;
  official_items: string;
  practice_items: number;
  description: string;
  tip: string;
}

export interface SectionSpec {
  id: ExamSectionId;
  label: string;
  short_label: string;
  seconds: number;
  item_count: number;
  claim: string;
  directions: string[];
  modules: ModuleSpec[];
}

export const SECTION_SPECS: Record<ExamSectionId, SectionSpec> = {
  reading: {
    id: "reading",
    label: "Reading",
    short_label: "Reading",
    seconds: SECTION_SECONDS.reading,
    item_count: 50,
    claim: "Process academic written texts for meaning and form, and read a variety of formats.",
    directions: [
      "The Reading section has 50 questions in this practice form: Complete the Words (30), Read in Daily Life (10), and Read an Academic Passage (10).",
      "You have 30 minutes for the whole section. You may move between questions within this section, but you cannot return after the section is submitted.",
      "All passage text stays on screen while you answer its questions. Select the best answer for each question.",
      "In Complete the Words, type the missing letters (or the whole word) for each blank. Spelling counts.",
    ],
    modules: [
      {
        task_type: "complete_words",
        label: "Complete the Words",
        official_items: "30",
        practice_items: 30,
        description: "Short academic passages with five words partly blanked out; supply the missing letters.",
        tip: "Use grammar and meaning together: decide the part of speech first, then the exact word form.",
      },
      {
        task_type: "daily_life",
        label: "Read in Daily Life",
        official_items: "5–15",
        practice_items: 10,
        description: "Short everyday texts (emails, notices, flyers, messages) with 2–3 questions per set.",
        tip: "Read the question stem first so you know which detail to scan for in the text.",
      },
      {
        task_type: "academic_passage",
        label: "Read an Academic Passage",
        official_items: "5–15",
        practice_items: 10,
        description: "Extended academic passages with questions on main ideas, details, inference, vocabulary, and structure.",
        tip: "Track the function of each paragraph; wrong answers often quote the text but distort its claim.",
      },
    ],
  },
  listening: {
    id: "listening",
    label: "Listening",
    short_label: "Listening",
    seconds: SECTION_SECONDS.listening,
    item_count: 47,
    claim: "Understand spoken English in academic and social contexts, from short exchanges to extended academic talks.",
    directions: [
      "The Listening section has 47 questions in this practice form: Listen and Choose a Response (15), Listen to a Conversation (10), Listen to an Announcement (6), and Listen to an Academic Talk (16).",
      "You have 29 minutes for the whole section. Audio plays with your browser's synthesized speech; it plays once per stimulus in exam mode.",
      "Questions appear after each audio stimulus finishes. You may move between stimuli within this section, but you cannot return after the section is submitted.",
      "Use headphones or speakers at a comfortable volume. If audio is unavailable in your browser, the transcript is shown after you try to play it.",
    ],
    modules: [
      {
        task_type: "choose_response",
        label: "Listen and Choose a Response",
        official_items: "15–19",
        practice_items: 15,
        description: "A short question or statement followed by three possible responses; choose the best one.",
        tip: "Decide what the speaker wants (information, permission, or action) before comparing the options.",
      },
      {
        task_type: "conversation",
        label: "Listen to a Conversation",
        official_items: "10",
        practice_items: 10,
        description: "Two short conversations between two speakers, each with five questions.",
        tip: "Note the speakers' relationship and what each person plans to do next.",
      },
      {
        task_type: "announcement",
        label: "Listen to an Announcement",
        official_items: "6–10",
        practice_items: 6,
        description: "Short campus or classroom announcements with two questions each.",
        tip: "Listen for the main change and the time or location attached to it.",
      },
      {
        task_type: "academic_talk",
        label: "Listen to an Academic Talk",
        official_items: "8–16",
        practice_items: 16,
        description: "Short academic talks or lecture excerpts with four questions each.",
        tip: "Listen for the opening question and signpost phrases such as \"First\" and \"However\".",
      },
    ],
  },
  writing: {
    id: "writing",
    label: "Writing",
    short_label: "Writing",
    seconds: SECTION_SECONDS.writing,
    item_count: 12,
    claim: "Produce grammatically accurate and contextually appropriate written English, from sentences to full tasks.",
    directions: [
      "The Writing section has 12 questions in this practice form: Build a Sentence (10, 1 point each), Write an Email (1, 0–5), and Write for an Academic Discussion (1, 0–5).",
      "You have 23 minutes total: about 6 minutes for Build a Sentence, 7 minutes for the email, and 10 minutes for the discussion.",
      "In Build a Sentence, select the words in the order that forms a complete, grammatical sentence.",
      "Your email and discussion are graded on the ETS-style 0–5 scale using the practice rubric, with stricter caps and improvement feedback.",
    ],
    modules: [
      {
        task_type: "build_sentence",
        label: "Build a Sentence",
        official_items: "10",
        practice_items: 10,
        description: "Scrambled words/phrases; arrange them into one grammatical sentence. 1 point each.",
        tip: "Find the subject and main verb first, then attach modifiers, clauses, and punctuation.",
      },
      {
        task_type: "email",
        label: "Write an Email",
        official_items: "1",
        practice_items: 1,
        description: "Write an email about an academic or social situation, covering three specific instructions. Max 5 points.",
        tip: "Cover all three instructions explicitly, use a fitting greeting and sign-off, and state your purpose early.",
      },
      {
        task_type: "discussion",
        label: "Write for an Academic Discussion",
        official_items: "1",
        practice_items: 1,
        description: "Contribute to an online class discussion with at least 100 words, responding to classmates. Max 5 points.",
        tip: "State your view, engage both classmates by name, and support each reason with a concrete example.",
      },
    ],
  },
  speaking: {
    id: "speaking",
    label: "Speaking",
    short_label: "Speaking",
    seconds: SECTION_SECONDS.speaking,
    item_count: 11,
    claim: "Speak intelligibly and coherently, repeating sentences accurately and responding spontaneously in an interview.",
    directions: [
      "The Speaking section has 11 tasks in this practice form: Listen and Repeat (7) and Take an Interview (4).",
      "You have 8 minutes for the whole section. For Listen and Repeat, audio plays once and you repeat it within 25 seconds.",
      "For Take an Interview, you hear a scenario and four questions; you have 10 seconds to prepare and 45 seconds to answer each question.",
      "Your microphone is used only in your browser. The practice rater scores your transcript, not your pronunciation, and says so in the report.",
    ],
    modules: [
      {
        task_type: "listen_repeat",
        label: "Listen and Repeat",
        official_items: "7",
        practice_items: 7,
        description: "Hear a sentence once, then repeat it accurately and intelligibly. Max 5 points each.",
        tip: "Repeat in one continuous phrase and keep the sentence's stress and rhythm.",
      },
      {
        task_type: "interview",
        label: "Take an Interview",
        official_items: "4",
        practice_items: 4,
        description: "Hear a scenario and four questions; answer each with clear, elaborated speech. Max 5 points each.",
        tip: "Answer the question directly, give one concrete example, and explain why it matters.",
      },
    ],
  },
};

export const SECTION_ORDER_SPECS: readonly SectionSpec[] = EXAM_SECTION_ORDER.map(
  (id) => SECTION_SPECS[id],
);

/** Practice pick counts that add up to the official 50 / 47 / 12 / 11 items. */
export const PRACTICE_PICK_COUNTS = {
  reading: {
    complete_words_passages: 6,
    daily_life_sets: 4,
    academic_passages: 2,
  },
  listening: {
    choose_response: 15,
    conversations: 2,
    announcements: 3,
    talks: 4,
  },
  writing: { build_sentences: 10 },
  speaking: { listen_repeat: 7, interviews: 1 },
} as const;

/** Official item ranges by task as published in the 2026 blueprint. */
export const OFFICIAL_TASK_RANGES = [
  { section: "Reading", task: "Complete the Words", items: "30" },
  { section: "Reading", task: "Read in Daily Life", items: "5–15" },
  { section: "Reading", task: "Read an Academic Passage", items: "5–15" },
  { section: "Listening", task: "Listen and Choose a Response", items: "15–19" },
  { section: "Listening", task: "Listen to a Conversation", items: "10" },
  { section: "Listening", task: "Listen to an Announcement", items: "6–10" },
  { section: "Listening", task: "Listen to an Academic Talk", items: "8–16" },
  { section: "Writing", task: "Build a Sentence", items: "10" },
  { section: "Writing", task: "Write an Email", items: "1" },
  { section: "Writing", task: "Write for an Academic Discussion", items: "1" },
  { section: "Speaking", task: "Listen and Repeat", items: "7" },
  { section: "Speaking", task: "Take an Interview", items: "4" },
] as const;

/* ------------------------------------------------------------------ */
/* Practice band conversion                                            */
/* ------------------------------------------------------------------ */

const BAND_THRESHOLDS: readonly { min: number; band: number }[] = [
  { min: 93, band: 6 },
  { min: 86, band: 5.5 },
  { min: 78, band: 5 },
  { min: 70, band: 4.5 },
  { min: 62, band: 4 },
  { min: 54, band: 3.5 },
  { min: 46, band: 3 },
  { min: 38, band: 2.5 },
  { min: 30, band: 2 },
  { min: 22, band: 1.5 },
  { min: 0, band: 1 },
];

/**
 * Practice-only percent → 1–6 half-band cutoffs (highest first). Shown on the
 * exam overview so students can see exactly how practice percentages map to
 * bands; deliberately demanding at the top (93%+ for a 6).
 */
export const PRACTICE_BAND_TABLE: readonly { min: number; band: number }[] = BAND_THRESHOLDS;

/**
 * Converts a section percentage (0–100) into an approximate 1–6 half-band
 * practice score. Deliberately demanding at the top: 93%+ is needed for a 6.
 */
export function bandFromPercent(percent: number): number {
  const p = Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0;
  for (const t of BAND_THRESHOLDS) {
    if (p >= t.min) return t.band;
  }
  return 1;
}

/** Overall band = average of section bands rounded to nearest half band. */
export function overallBandFromSections(bands: number[]): number {
  if (bands.length === 0) return 1;
  const average = bands.reduce((sum, b) => sum + b, 0) / bands.length;
  return Math.round(average * 2) / 2;
}

const COMPARABLE_ANCHORS: readonly { band: number; score: number }[] = [
  { band: 1, score: 0 },
  { band: 1.5, score: 12 },
  { band: 2, score: 24 },
  { band: 2.5, score: 37 },
  { band: 3, score: 50 },
  { band: 3.5, score: 61 },
  { band: 4, score: 72 },
  { band: 4.5, score: 83 },
  { band: 5, score: 95 },
  { band: 5.5, score: 107 },
  { band: 6, score: 120 },
];

/**
 * Approximate transitional 0–120 comparable score for a 1–6 band.
 * This is a practice interpolation, not an official ETS concordance.
 */
export function comparableScoreFromBand(band: number): number {
  const b = Math.max(1, Math.min(6, band));
  for (let i = 0; i < COMPARABLE_ANCHORS.length - 1; i++) {
    const a = COMPARABLE_ANCHORS[i]!;
    const c = COMPARABLE_ANCHORS[i + 1]!;
    if (b >= a.band && b <= c.band) {
      const ratio = (b - a.band) / (c.band - a.band);
      return Math.round(a.score + ratio * (c.score - a.score));
    }
  }
  return 0;
}

export function formatBand(band: number): string {
  return Number.isFinite(band) ? band.toFixed(1) : "—";
}

export function sectionLabel(section: ExamSectionId): string {
  return SECTION_SPECS[section].label;
}

import { describe, expect, it } from "vitest";
import {
  ACADEMIC_PASSAGE_BANK,
  COMPLETE_WORDS_BANK,
  DAILY_LIFE_BANK,
  type ReadingMcq,
} from "@/lib/reading-bank";
import {
  ACADEMIC_TALK_BANK,
  ANNOUNCEMENT_BANK,
  CHOOSE_RESPONSE_BANK,
  CONVERSATION_BANK,
} from "@/lib/listening-bank";
import { BUILD_SENTENCE_BANK } from "@/lib/build-sentence-bank";
import { INTERVIEW_SET_BANK, LISTEN_REPEAT_BANK } from "@/lib/speaking-bank";
import { buildExamForm, formCounts } from "@/lib/exam-form";
import {
  EXAM_SECTION_ORDER,
  FULL_EXAM_BASE_SECONDS,
  OFFICIAL_TASK_RANGES,
  PRACTICE_BAND_TABLE,
  PRACTICE_PICK_COUNTS,
  SECTION_ITEM_COUNTS,
  SECTION_SECONDS,
  SECTION_SPECS,
  bandFromPercent,
  comparableScoreFromBand,
  overallBandFromSections,
} from "@/lib/exam-blueprint";
import { completeWordsKeySet } from "./helpers/exam";

describe("2026 exam blueprint", () => {
  it("matches the official section order, timings, and item totals", () => {
    expect(EXAM_SECTION_ORDER).toEqual(["reading", "listening", "writing", "speaking"]);
    expect(SECTION_SECONDS).toEqual({
      reading: 30 * 60,
      listening: 29 * 60,
      writing: 23 * 60,
      speaking: 8 * 60,
    });
    expect(FULL_EXAM_BASE_SECONDS).toBe(90 * 60);
    expect(SECTION_ITEM_COUNTS).toEqual({ reading: 50, listening: 47, writing: 12, speaking: 11 });
    expect(
      EXAM_SECTION_ORDER.reduce((sum, id) => sum + SECTION_ITEM_COUNTS[id], 0),
    ).toBe(120);
    for (const id of EXAM_SECTION_ORDER) {
      expect(SECTION_SPECS[id].item_count).toBe(SECTION_ITEM_COUNTS[id]);
      expect(SECTION_SPECS[id].seconds).toBe(SECTION_SECONDS[id]);
    }
  });

  it("lists the official task ranges from the 2026 specifications", () => {
    expect(OFFICIAL_TASK_RANGES).toEqual([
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
    ]);
  });

  it("has enough original bank items for every practice pick", () => {
    const pc = PRACTICE_PICK_COUNTS;
    expect(COMPLETE_WORDS_BANK.length).toBeGreaterThanOrEqual(pc.reading.complete_words_passages);
    expect(DAILY_LIFE_BANK.length).toBeGreaterThanOrEqual(pc.reading.daily_life_sets);
    expect(ACADEMIC_PASSAGE_BANK.length).toBeGreaterThanOrEqual(pc.reading.academic_passages);
    expect(CHOOSE_RESPONSE_BANK.length).toBeGreaterThanOrEqual(pc.listening.choose_response);
    expect(CONVERSATION_BANK.length).toBeGreaterThanOrEqual(pc.listening.conversations);
    expect(ANNOUNCEMENT_BANK.length).toBeGreaterThanOrEqual(pc.listening.announcements);
    expect(ACADEMIC_TALK_BANK.length).toBeGreaterThanOrEqual(pc.listening.talks);
    expect(BUILD_SENTENCE_BANK.length).toBeGreaterThanOrEqual(pc.writing.build_sentences);
    expect(LISTEN_REPEAT_BANK.length).toBeGreaterThanOrEqual(pc.speaking.listen_repeat);
    expect(INTERVIEW_SET_BANK.length).toBeGreaterThanOrEqual(pc.speaking.interviews);
    for (const set of INTERVIEW_SET_BANK) expect(set.questions).toHaveLength(4);
  });

  it("converts percentages to demanding 1–6 half bands", () => {
    expect(PRACTICE_BAND_TABLE[0]).toEqual({ min: 93, band: 6 });
    expect(bandFromPercent(100)).toBe(6);
    expect(bandFromPercent(93)).toBe(6);
    expect(bandFromPercent(92.99)).toBe(5.5);
    expect(bandFromPercent(86)).toBe(5.5);
    expect(bandFromPercent(85.9)).toBe(5);
    expect(bandFromPercent(62)).toBe(4);
    expect(bandFromPercent(54)).toBe(3.5);
    expect(bandFromPercent(30)).toBe(2);
    expect(bandFromPercent(22)).toBe(1.5);
    expect(bandFromPercent(21.99)).toBe(1);
    expect(bandFromPercent(0)).toBe(1);
    expect(bandFromPercent(Number.NaN)).toBe(1);
  });

  it("averages section bands and rounds to the nearest half band", () => {
    expect(overallBandFromSections([4, 4, 4, 4])).toBe(4);
    expect(overallBandFromSections([4, 4, 4, 5])).toBe(4.5);
    expect(overallBandFromSections([4.5, 5, 3.5, 4])).toBe(4.5);
    expect(overallBandFromSections([5.5, 5.5, 6, 6])).toBe(6); // 5.75 rounds half up
    expect(overallBandFromSections([5, 5, 5.5, 5.5])).toBe(5.5);
    expect(overallBandFromSections([4.5, 5, 5.5, 5.5])).toBe(5);
    expect(overallBandFromSections([5.5, 6, 6, 6])).toBe(6);
    expect(overallBandFromSections([1, 1, 1, 1])).toBe(1);
  });

  it("interpolates a monotonic 0–120 comparable approximation", () => {
    expect(comparableScoreFromBand(1)).toBe(0);
    expect(comparableScoreFromBand(3)).toBe(50);
    expect(comparableScoreFromBand(4)).toBe(72);
    expect(comparableScoreFromBand(5)).toBe(95);
    expect(comparableScoreFromBand(6)).toBe(120);
    let last = -1;
    for (let band = 1; band <= 6; band += 0.5) {
      const score = comparableScoreFromBand(band);
      expect(score).toBeGreaterThanOrEqual(last);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(120);
      last = score;
    }
  });
});

describe("buildExamForm", () => {
  const SEEDS = [0, 1, 7, 42, 2026, 65535, 0xffffffff];

  it("reproduces the 50 / 47 / 12 / 11 totals for every seed", () => {
    for (const seed of SEEDS) {
      const counts = formCounts(buildExamForm(seed));
      expect(counts.reading).toEqual({
        total: 50,
        complete_words: 30,
        daily_life: 10,
        academic: 10,
      });
      expect(counts.listening).toEqual({
        total: 47,
        choose_response: 15,
        conversation: 10,
        announcement: 6,
        academic_talk: 16,
      });
      expect(counts.writing).toEqual({
        total: 12,
        build_sentence: 10,
        email: 1,
        discussion: 1,
      });
      expect(counts.speaking).toEqual({ total: 11, listen_repeat: 7, interview: 4 });
      expect(
        counts.reading.total + counts.listening.total + counts.writing.total + counts.speaking.total,
      ).toBe(120);
    }
  });

  it("stays inside every official range where ETS publishes one", () => {
    for (const seed of SEEDS) {
      const form = buildExamForm(seed);
      const dailyLifeItems = form.reading.daily_life.reduce((n, s) => n + s.questions.length, 0);
      const academicItems = form.reading.academic.reduce((n, p) => n + p.questions.length, 0);
      const announcements = form.listening.announcements.reduce((n, s) => n + s.questions.length, 0);
      const talks = form.listening.talks.reduce((n, s) => n + s.questions.length, 0);
      expect(form.reading.complete_words.reduce((n, p) => n + p.blanks.length, 0)).toBe(30);
      expect(dailyLifeItems).toBeGreaterThanOrEqual(5);
      expect(dailyLifeItems).toBeLessThanOrEqual(15);
      expect(academicItems).toBeGreaterThanOrEqual(5);
      expect(academicItems).toBeLessThanOrEqual(15);
      expect(form.listening.choose_response.length).toBeGreaterThanOrEqual(15);
      expect(form.listening.choose_response.length).toBeLessThanOrEqual(19);
      expect(announcements).toBeGreaterThanOrEqual(6);
      expect(announcements).toBeLessThanOrEqual(10);
      expect(talks).toBeGreaterThanOrEqual(8);
      expect(talks).toBeLessThanOrEqual(16);
    }
  });

  it("is deterministic per seed so a refresh rebuilds the same form", () => {
    for (const seed of SEEDS) {
      expect(buildExamForm(seed)).toEqual(buildExamForm(seed));
    }
    expect(buildExamForm(2026)).not.toEqual(buildExamForm(2027));
    const fingerprints = new Set(SEEDS.map((seed) => JSON.stringify(buildExamForm(seed).reading)));
    expect(fingerprints.size).toBeGreaterThan(1);
    const listeningFingerprints = new Set(
      SEEDS.map((seed) => JSON.stringify(buildExamForm(seed).listening)),
    );
    expect(listeningFingerprints.size).toBeGreaterThan(1);
    const speakingFingerprints = new Set(
      SEEDS.map((seed) => JSON.stringify(buildExamForm(seed).speaking)),
    );
    expect(speakingFingerprints.size).toBeGreaterThan(1);
  });

  it("normalizes negative and non-finite seeds instead of throwing", () => {
    expect(buildExamForm(-5).seed).toBe(5);
    expect(buildExamForm(Number.NaN).seed).toBe(1);
    expect(buildExamForm(Number.POSITIVE_INFINITY).seed).toBe(1);
  });

  it("builds well-formed Reading items", () => {
    for (const seed of SEEDS) {
      const form = buildExamForm(seed);
      const passageIds = new Set<string>();
      for (const passage of form.reading.complete_words) {
        expect(passageIds.has(passage.id)).toBe(false);
        passageIds.add(passage.id);
        expect(passage.blanks.length).toBe(5);
        for (const blank of passage.blanks) {
          expect(blank.answer).toBe(blank.answer.toLowerCase());
          expect(blank.answer.startsWith(blank.prefix)).toBe(true);
          expect(blank.answer.length).toBeGreaterThan(blank.prefix.length);
          expect(passage.text).toContain(`{{${blank.id}}}`);
        }
      }
      const mcqIds = new Set<string>();
      const checkMcq = (q: ReadingMcq) => {
        expect(mcqIds.has(q.id)).toBe(false);
        mcqIds.add(q.id);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.prompt.length).toBeGreaterThan(10);
        expect(q.explanation.length).toBeGreaterThan(10);
        expect(q.skill.length).toBeGreaterThan(2);
      };
      for (const set of form.reading.daily_life) {
        expect(set.questions.length).toBeGreaterThanOrEqual(2);
        expect(set.questions.length).toBeLessThanOrEqual(3);
        set.questions.forEach(checkMcq);
      }
      for (const passage of form.reading.academic) {
        expect(passage.questions.length).toBeGreaterThanOrEqual(4);
        passage.questions.forEach(checkMcq);
      }
      expect(mcqIds.size).toBe(20);
      expect(completeWordsKeySet(form)).toEqual(
        expect.arrayContaining([`cw:${form.reading.complete_words[0]!.id}:b1`]),
      );
    }
  });

  it("builds well-formed Listening items", () => {
    for (const seed of SEEDS) {
      const form = buildExamForm(seed);
      const ids = new Set<string>();
      const checkMcq = (q: { id: string; prompt: string; options: string[]; answer: number; explanation: string }) => {
        expect(ids.has(q.id)).toBe(false);
        ids.add(q.id);
        expect(q.options.length).toBeGreaterThanOrEqual(3);
        expect(Number.isInteger(q.answer)).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.prompt.length).toBeGreaterThan(10);
        expect(q.explanation.length).toBeGreaterThan(10);
      };
      for (const item of form.listening.choose_response) {
        expect(item.options).toHaveLength(3);
        checkMcq(item);
        expect(item.context.length).toBeGreaterThan(2);
      }
      for (const set of form.listening.conversations) {
        expect(set.lines.length).toBeGreaterThanOrEqual(4);
        expect(new Set(set.lines.map((l) => l.speaker)).size).toBeGreaterThanOrEqual(2);
        expect(set.questions).toHaveLength(5);
        set.questions.forEach(checkMcq);
      }
      for (const set of form.listening.announcements) {
        expect(set.transcript.length).toBeGreaterThan(80);
        expect(set.questions).toHaveLength(2);
        set.questions.forEach(checkMcq);
      }
      for (const set of form.listening.talks) {
        expect(set.transcript.length).toBeGreaterThan(120);
        expect(set.questions).toHaveLength(4);
        set.questions.forEach(checkMcq);
      }
      expect(ids.size).toBe(47);
    }
  });

  it("builds well-formed Writing and Speaking items", () => {
    for (const seed of SEEDS) {
      const form = buildExamForm(seed);
      expect(form.writing.build).toHaveLength(10);
      for (const item of form.writing.build) {
        expect(item.answer.length).toBeGreaterThanOrEqual(3);
        expect(item.answer.every((token) => token.trim().length > 0)).toBe(true);
        expect(item.skill.length).toBeGreaterThan(2);
        expect(item.explanation.length).toBeGreaterThan(10);
      }
      expect(form.writing.email.type).toBe("email");
      expect(form.writing.email.instructions).toHaveLength(3);
      expect(form.writing.email.time_limit_seconds).toBe(420);
      expect(form.writing.discussion.type).toBe("discussion");
      expect(form.writing.discussion.student_posts).toHaveLength(2);
      expect(form.writing.discussion.time_limit_seconds).toBe(600);

      expect(form.speaking.listen_repeat).toHaveLength(7);
      for (const item of form.speaking.listen_repeat) {
        expect(item.text.split(/\s+/).length).toBeGreaterThanOrEqual(6);
        expect(item.tip.length).toBeGreaterThan(10);
      }
      expect(form.speaking.interview.questions).toHaveLength(4);
      const allKeys = new Set<string>();
      for (const item of form.speaking.listen_repeat) {
        expect(allKeys.has(`repeat:${item.id}`)).toBe(false);
        allKeys.add(`repeat:${item.id}`);
      }
      for (const q of form.speaking.interview.questions) {
        expect(allKeys.has(`interview:${q.id}`)).toBe(false);
        allKeys.add(`interview:${q.id}`);
        expect(q.keywords.length).toBeGreaterThan(0);
        expect(q.model_answer.split(/\s+/).length).toBeGreaterThanOrEqual(25);
        expect(q.hint.length).toBeGreaterThan(10);
      }
      expect(allKeys.size).toBe(11);
    }
  });
});

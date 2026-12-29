import { describe, expect, it } from "vitest";
import {
  blankSuffix,
  buildSpeakingRecords,
  finalizeExamResult,
  isBuildSentenceCorrect,
  isCompleteWordCorrect,
  normalizeCtWTyped,
  repeatKey,
  interviewKey,
  scoreListening,
  scoreReading,
  scoreSpeaking,
  scoreSpeakingFromAnswers,
  scoreWriting,
  scrambleSentenceTokens,
} from "@/lib/exam-scoring";
import { buildExamForm, ctwKey } from "@/lib/exam-form";
import { completeWordsKeySet, perfectListeningAnswers, perfectReadingAnswers } from "./helpers/exam";
import { gradeWithBuiltin } from "@/lib/builtin-grader";
import { blankResponseFeedback } from "@/lib/blank-feedback";
import {
  BLUEPRINT_VERSION,
  EXAM_DISCLAIMER,
  EXAM_SECTION_ORDER,
  bandFromPercent,
  comparableScoreFromBand,
  overallBandFromSections,
} from "@/lib/exam-blueprint";
import { BUILD_SENTENCE_BANK } from "@/lib/build-sentence-bank";
import type { SectionResult, SpeakingExamRecord } from "@/lib/exam-types";

describe("Complete the Words normalization", () => {
  const blank = { prefix: "ext", answer: "extension" };

  it("accepts the missing letters, the whole word, or prefix plus letters", () => {
    expect(isCompleteWordCorrect(blank, "ension")).toBe(true);
    expect(isCompleteWordCorrect(blank, "EXTENSION")).toBe(true);
    expect(isCompleteWordCorrect(blank, "extension")).toBe(true);
    expect(isCompleteWordCorrect(blank, "ext ension")).toBe(true);
    expect(isCompleteWordCorrect(blank, "ext-ension.")).toBe(true);
    expect(isCompleteWordCorrect(blank, "  Ension  ")).toBe(true);
  });

  it("rejects wrong spellings, fragments, and empty answers", () => {
    expect(isCompleteWordCorrect(blank, "extensoin")).toBe(false);
    expect(isCompleteWordCorrect(blank, "ext")).toBe(false);
    expect(isCompleteWordCorrect(blank, "")).toBe(false);
    expect(isCompleteWordCorrect(blank, "   ")).toBe(false);
    expect(isCompleteWordCorrect({ prefix: "book", answer: "booked" }, "book")).toBe(false);
    expect(isCompleteWordCorrect({ prefix: "book", answer: "booked" }, "ed")).toBe(true);
    expect(isCompleteWordCorrect({ prefix: "book", answer: "booked" }, "booked")).toBe(true);
    expect(isCompleteWordCorrect({ prefix: "book", answer: "booked" }, "booked!")).toBe(true);
    expect(isCompleteWordCorrect({ prefix: "book", answer: "booked" }, "ing")).toBe(false);
  });

  it("derives the missing suffix and normalizes typed input", () => {
    expect(blankSuffix(blank)).toBe("ension");
    expect(blankSuffix({ prefix: "book", answer: "booked" })).toBe("ed");
    expect(blankSuffix({ prefix: "cat", answer: "cat" })).toBeNull();
    expect(blankSuffix({ prefix: "dog", answer: "cat" })).toBeNull();
    expect(normalizeCtWTyped("  En-Sion! ")).toBe("ension");
    expect(normalizeCtWTyped("123")).toBe("");
  });
});

describe("Build a Sentence scoring", () => {
  const item = BUILD_SENTENCE_BANK[0]!;

  it("requires the exact token order, ignoring case and extra whitespace", () => {
    expect(isBuildSentenceCorrect(item, item.answer)).toBe(true);
    expect(
      isBuildSentenceCorrect(
        item,
        item.answer.map((t) => `  ${t.toUpperCase()}  `),
      ),
    ).toBe(true);
    expect(isBuildSentenceCorrect(item, [...item.answer].reverse())).toBe(false);
    expect(isBuildSentenceCorrect(item, item.answer.slice(0, -1))).toBe(false);
    expect(isBuildSentenceCorrect(item, [...item.answer, "extra"])).toBe(false);
    expect(isBuildSentenceCorrect(item, undefined)).toBe(false);
    expect(isBuildSentenceCorrect(item, [])).toBe(false);
  });

  it("scrambles tokens deterministically without ever showing the correct order", () => {
    for (const seed of [0, 1, 42, 2026, 0xdeadbeef]) {
      for (const bankItem of BUILD_SENTENCE_BANK) {
        const scrambled = scrambleSentenceTokens(bankItem, seed);
        expect(scrambled).toEqual(scrambleSentenceTokens(bankItem, seed));
        expect([...scrambled].sort()).toEqual([...bankItem.answer].sort());
        expect(scrambled).not.toEqual(bankItem.answer);
        expect(isBuildSentenceCorrect(bankItem, scrambled)).toBe(false);
      }
    }
    expect(scrambleSentenceTokens(item, 1)).not.toEqual(scrambleSentenceTokens(item, 2));
  });
});

describe("Reading section scoring", () => {
  const form = buildExamForm(2026);

  it("awards 50/50 and band 6 for a perfect paper, accepting whole words in any case", () => {
    const result = scoreReading(form, perfectReadingAnswers(form), 1234);
    expect(result.section).toBe("reading");
    expect(result.raw).toBe(50);
    expect(result.max_raw).toBe(50);
    expect(result.blueprint_max_raw).toBe(50);
    expect(result.percent).toBe(100);
    expect(result.band).toBe(6);
    expect(result.time_used_seconds).toBe(1234);
    expect(result.items).toHaveLength(50);
    expect(result.items.every((i) => i.correct)).toBe(true);
    expect(result.breakdown.map((b) => [b.task_type, b.earned, b.possible])).toEqual([
      ["complete_words", 30, 30],
      ["daily_life", 10, 10],
      ["academic_passage", 10, 10],
    ]);
    expect(completeWordsKeySet(form)).toHaveLength(30);
  });

  it("scores an empty paper as 0 with floor band 1", () => {
    const result = scoreReading(form, {}, 0);
    expect(result.raw).toBe(0);
    expect(result.max_raw).toBe(50);
    expect(result.percent).toBe(0);
    expect(result.band).toBe(1);
    expect(result.items.every((i) => !i.correct)).toBe(true);
    expect(result.items.every((i) => i.user_response === "(no answer)")).toBe(true);
  });

  it("scores modules independently and reports partial credit by module", () => {
    const answers: Record<string, string> = {};
    // All 30 Complete-the-Words blanks: type just the missing letters for half, full word for the rest.
    const cwKeys = completeWordsKeySet(form);
    form.reading.complete_words.forEach((passage, pIndex) => {
      passage.blanks.forEach((blank, bIndex) => {
        const missing = blank.answer.slice(blank.prefix.length);
        const useMissingOnly = (pIndex + bIndex) % 2 === 0;
        answers[ctwKey(passage.id, blank.id)] = useMissingOnly ? missing : blank.answer;
      });
    });
    // One wrong Complete-the-Words spelling.
    answers[cwKeys[0]!] = "definitelywrong";
    // All daily-life questions except one.
    const dlQuestions = form.reading.daily_life.flatMap((s) => s.questions);
    dlQuestions.forEach((q, i) => {
      answers[q.id] = String(i === 0 ? (q.answer + 1) % q.options.length : q.answer);
    });
    // No academic answers.

    const result = scoreReading(form, answers, 900);
    expect(result.breakdown.map((b) => [b.task_type, b.earned, b.possible])).toEqual([
      ["complete_words", 29, 30],
      ["daily_life", dlQuestions.length - 1, dlQuestions.length],
      ["academic_passage", 0, 10],
    ]);
    expect(result.raw).toBe(29 + dlQuestions.length - 1);
    expect(result.max_raw).toBe(50);
    expect(result.percent).toBeCloseTo(((29 + dlQuestions.length - 1) / 50) * 100, 5);
    expect(result.band).toBe(bandFromPercent(result.percent));
    const wrongCw = result.items.find((i) => i.id === cwKeys[0]!);
    expect(wrongCw?.correct).toBe(false);
    expect(wrongCw?.expected_response).toBe(form.reading.complete_words[0]!.blanks[0]!.answer);
  });
});

describe("Listening section scoring", () => {
  const form = buildExamForm(77);

  it("awards 47/47 and band 6 for a perfect paper", () => {
    const result = scoreListening(form, perfectListeningAnswers(form), 700);
    expect(result.raw).toBe(47);
    expect(result.max_raw).toBe(47);
    expect(result.blueprint_max_raw).toBe(47);
    expect(result.percent).toBe(100);
    expect(result.band).toBe(6);
    expect(result.items).toHaveLength(47);
    expect(result.breakdown.map((b) => [b.task_type, b.earned, b.possible])).toEqual([
      ["choose_response", 15, 15],
      ["conversation", 10, 10],
      ["announcement", 6, 6],
      ["academic_talk", 16, 16],
    ]);
  });

  it("scores empty and partial papers by module", () => {
    const empty = scoreListening(form, {}, 0);
    expect(empty.raw).toBe(0);
    expect(empty.band).toBe(1);

    const answers: Record<string, number> = {};
    form.listening.choose_response.forEach((item, i) => {
      answers[item.id] = i === 0 ? (item.answer + 1) % item.options.length : item.answer;
    });
    // Half of the conversation questions, none of announcements/talks.
    for (const set of form.listening.conversations) {
      set.questions.forEach((q, i) => {
        if (i < 2) answers[q.id] = q.answer;
        else if (i === 2) answers[q.id] = (q.answer + 1) % q.options.length;
      });
    }
    const result = scoreListening(form, answers, 500);
    expect(result.breakdown.map((b) => [b.task_type, b.earned, b.possible, b.items_correct, b.items_total])).toEqual([
      ["choose_response", 14, 15, 14, 15],
      ["conversation", 4, 10, 4, 10],
      ["announcement", 0, 6, 0, 6],
      ["academic_talk", 0, 16, 0, 16],
    ]);
    expect(result.raw).toBe(18);
    expect(result.max_raw).toBe(47);
    expect(result.band).toBe(bandFromPercent(result.percent));
  });
});

describe("Writing section scoring", () => {
  const form = buildExamForm(2026);
  const emailResponse =
    "Dear Professor Alvarez,\n\nI am writing to request a two-day extension on the research summary due Friday. I was selected to present at the undergraduate symposium on Thursday, and the final practice session runs until late that evening, so I have not had enough time to revise my draft carefully. Could I submit the summary on Sunday by 5 p.m. instead? I have already finished the introduction and two of the three sections, and I will use the weekend to check my sources and add the final analysis. Thank you for considering my request.\n\nSincerely,\nMaya Chen";
  const discussionResponse =
    "I agree with Professor Lin that cities should invest more in public transportation, but I think the strongest reason is reliability rather than cost. Last summer I commuted to my internship by bus, and I often waited thirty minutes for a bus that the schedule said would arrive every ten minutes. Because I could not predict when I would arrive, I started driving, even though the bus was cheaper. If a city wants people to leave their cars at home, it should first make buses and trains frequent and dependable. For example, my cousin lives in a city where buses come every eight minutes, and she sold her car because she no longer needed it. In short, affordable fares help, but reliable service is what changes habits.";
  const emailFeedback = gradeWithBuiltin({
    prompt: form.writing.email,
    response: emailResponse,
    time_used_seconds: 300,
    time_limit_seconds: 420,
  });
  const discussionFeedback = gradeWithBuiltin({
    prompt: form.writing.discussion,
    response: discussionResponse,
    time_used_seconds: 400,
    time_limit_seconds: 600,
  });

  it("combines Build a Sentence with the two rubric-graded writing tasks out of 20", () => {
    const buildAnswers: Record<string, string[]> = {};
    form.writing.build.forEach((item, i) => {
      buildAnswers[item.id] = i === 0 ? [...item.answer].reverse() : [...item.answer];
    });
    const result = scoreWriting({
      build: form.writing.build,
      buildAnswers,
      email: {
        prompt: form.writing.email,
        response: `  ${emailResponse}  `,
        feedback: emailFeedback,
        time_used_seconds: 301.4,
        time_limit_seconds: 420,
      },
      discussion: {
        prompt: form.writing.discussion,
        response: discussionResponse,
        feedback: discussionFeedback,
        time_used_seconds: 399.6,
        time_limit_seconds: 600,
      },
      timeUsedSeconds: 1100.6,
    });
    expect(result.max_raw).toBe(20);
    expect(result.blueprint_max_raw).toBe(20);
    expect(result.items).toHaveLength(10);
    expect(result.items[0]!.correct).toBe(false);
    expect(result.items.slice(1).every((i) => i.correct)).toBe(true);
    expect(result.raw).toBe(9 + emailFeedback.score + discussionFeedback.score);
    expect(result.percent).toBeCloseTo((result.raw / 20) * 100, 5);
    expect(result.band).toBe(bandFromPercent(result.percent));
    expect(result.breakdown).toEqual([
      { task_type: "build_sentence", label: "Build a Sentence", earned: 9, possible: 10, items_correct: 9, items_total: 10 },
      { task_type: "email", label: "Write an Email", earned: emailFeedback.score, possible: 5 },
      { task_type: "discussion", label: "Write for an Academic Discussion", earned: discussionFeedback.score, possible: 5 },
    ]);
    expect(result.writing?.email?.response).toBe(emailResponse.trim());
    expect(result.writing?.email?.time_used_seconds).toBe(301);
    expect(result.writing?.email?.word_count).toBe(emailFeedback.word_count);
    expect(result.writing?.discussion?.time_used_seconds).toBe(400);
    expect(result.time_used_seconds).toBe(1101);
  });

  it("gives blank email and discussion zero through the local blank feedback", () => {
    const buildAnswers: Record<string, string[]> = {};
    for (const item of form.writing.build) buildAnswers[item.id] = [];
    const result = scoreWriting({
      build: form.writing.build,
      buildAnswers,
      email: {
        prompt: form.writing.email,
        response: "",
        feedback: blankResponseFeedback(form.writing.email),
        time_used_seconds: 0,
        time_limit_seconds: 420,
      },
      discussion: {
        prompt: form.writing.discussion,
        response: "",
        feedback: blankResponseFeedback(form.writing.discussion),
        time_used_seconds: 0,
        time_limit_seconds: 600,
      },
      timeUsedSeconds: 60,
    });
    expect(result.raw).toBe(0);
    expect(result.max_raw).toBe(20);
    expect(result.band).toBe(1);
    expect(result.writing?.email?.feedback.score).toBe(0);
    expect(result.writing?.discussion?.feedback.score).toBe(0);
  });
});

describe("Speaking section scoring", () => {
  const form = buildExamForm(2026);
  const repeatItems = form.speaking.listen_repeat;
  const interview = form.speaking.interview;

  function repeatAnswer(text: string): { transcript: string; duration_seconds: number } {
    const words = text.split(/\s+/).length;
    return { transcript: text, duration_seconds: Math.max(1, Math.round((words / 140) * 60)) };
  }

  it("scores every answered item and excludes skipped items from the maximum", () => {
    const answers: Record<string, { transcript: string; duration_seconds: number }> = {};
    repeatItems.forEach((item) => {
      answers[repeatKey(item)] = repeatAnswer(item.text);
    });
    interview.questions.forEach((q) => {
      answers[interviewKey(q)] = { transcript: q.model_answer, duration_seconds: 35 };
    });

    const records = buildSpeakingRecords({
      listenRepeat: repeatItems,
      interview,
      answers,
      timeUsedSeconds: 420,
    });
    expect(records).toHaveLength(11);
    expect(records.every((r) => r.scored)).toBe(true);
    for (const record of records.filter((r) => r.task_type === "listen_repeat")) {
      expect(record.score).toBe(5);
      expect(record.max_score).toBe(5);
    }
    for (const record of records.filter((r) => r.task_type === "interview")) {
      expect(record.score).toBeGreaterThanOrEqual(3);
      expect(record.score).toBeLessThanOrEqual(5);
    }

    const result = scoreSpeaking(records, 420);
    expect(result.section).toBe("speaking");
    expect(result.max_raw).toBe(55);
    expect(result.blueprint_max_raw).toBe(55);
    expect(result.raw).toBe(records.reduce((sum, r) => sum + r.score, 0));
    expect(result.percent).toBeCloseTo((result.raw / 55) * 100, 5);
    expect(result.band).toBe(bandFromPercent(result.percent));
    expect(result.speaking_items).toHaveLength(11);
    expect(result.unscored_count).toBe(0);
    expect(result.breakdown.map((b) => [b.task_type, b.possible])).toEqual([
      ["listen_repeat", 35],
      ["interview", 20],
    ]);

    // Skipped items are unscored and leave max_raw rather than adding zeroes.
    const partialAnswers = {
      [repeatKey(repeatItems[0]!)]: repeatAnswer(repeatItems[0]!.text),
      [interviewKey(interview.questions[0]!)]: { transcript: "", duration_seconds: 0 },
      [interviewKey(interview.questions[1]!)]: {
        transcript: interview.questions[1]!.model_answer,
        duration_seconds: 30,
      },
    };
    const { records: partialRecords, result: partial } = scoreSpeakingFromAnswers(
      repeatItems,
      interview,
      partialAnswers,
      100,
    );
    expect(partialRecords).toHaveLength(11);
    expect(partialRecords.filter((r) => r.scored)).toHaveLength(2);
    expect(partial.max_raw).toBe(10);
    expect(partial.unscored_count).toBe(9);
    expect(partial.raw).toBe(
      partialRecords.find((r) => r.item_id === repeatKey(repeatItems[0]!))!.score +
        partialRecords.find((r) => r.item_id === interviewKey(interview.questions[1]!))!.score,
    );
    expect(partial.raw).toBeGreaterThan(0);

    const none = scoreSpeakingFromAnswers(repeatItems, interview, {}, 0).result;
    expect(none.raw).toBe(0);
    expect(none.max_raw).toBe(0);
    expect(none.percent).toBe(0);
    expect(none.band).toBe(1);
    expect(none.unscored_count).toBe(11);
  });

  it("strictly caps short, inaccurate repeats below full credit", () => {
    const item = repeatItems[0]!;
    const targetWords = item.text.split(/\s+/);
    const fragment = targetWords.slice(0, Math.max(2, Math.floor(targetWords.length * 0.4))).join(" ");
    const records: SpeakingExamRecord[] = buildSpeakingRecords({
      listenRepeat: [item],
      interview: { ...interview, questions: interview.questions },
      answers: {
        [repeatKey(item)]: { transcript: fragment, duration_seconds: 2 },
        [interviewKey(interview.questions[0]!)]: { transcript: "um you know stuff", duration_seconds: 5 },
      },
      timeUsedSeconds: 10,
    });
    const repeat = records.find((r) => r.item_id === repeatKey(item))!;
    expect(repeat.score).toBeLessThanOrEqual(2);
    const interviewRecord = records.find((r) => r.item_id === interviewKey(interview.questions[0]!))!;
    expect(interviewRecord.score).toBeLessThanOrEqual(1);
    const feedback = repeat.feedback;
    expect(feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
    expect(feedback.improvement_feedback.length).toBeLessThanOrEqual(4);
    expect(feedback.improvement_feedback.join(" ")).toMatch(/To (raise|keep)/);
    expect(feedback.dimensions.map((d) => d.score).every((s) => Number.isInteger(s) && s >= 0 && s <= 5)).toBe(true);
  });
});

describe("finalizeExamResult", () => {
  const form = buildExamForm(2026);

  function allSections(): SectionResult[] {
    const reading = scoreReading(form, perfectReadingAnswers(form), 1500);
    const listening = scoreListening(form, perfectListeningAnswers(form), 1400);
    const writingResult = scoreWriting({
      build: form.writing.build,
      buildAnswers: Object.fromEntries(form.writing.build.map((item) => [item.id, item.answer])),
      email: {
        prompt: form.writing.email,
        response: "Dear Professor, I am writing to request an extension because I was ill. Could I submit on Monday? Thank you for your understanding. Sincerely, Sam",
        feedback: gradeWithBuiltin({
          prompt: form.writing.email,
          response: "Dear Professor, I am writing to request an extension because I was ill. Could I submit on Monday? Thank you for your understanding. Sincerely, Sam",
          time_used_seconds: 200,
          time_limit_seconds: 420,
        }),
        time_used_seconds: 200,
        time_limit_seconds: 420,
      },
      discussion: {
        prompt: form.writing.discussion,
        response: "",
        feedback: blankResponseFeedback(form.writing.discussion),
        time_used_seconds: 0,
        time_limit_seconds: 600,
      },
      timeUsedSeconds: 900,
    });
    const speaking = scoreSpeakingFromAnswers(
      form.speaking.listen_repeat,
      form.speaking.interview,
      Object.fromEntries(
        form.speaking.listen_repeat.map((item) => [
          repeatKey(item),
          repeatAnswerFor(item.text),
        ]),
      ),
      300,
    ).result;
    return [reading, listening, writingResult, speaking];
  }

  function repeatAnswerFor(text: string) {
    const words = text.split(/\s+/).length;
    return { transcript: text, duration_seconds: Math.max(1, Math.round((words / 140) * 60)) };
  }

  it("orders sections, averages bands, and adds the comparable approximation for a full exam", () => {
    const sections = allSections();
    const shuffled = [sections[3]!, sections[0]!, sections[2]!, sections[1]!];
    const result = finalizeExamResult({
      id: "exam-1",
      created_at: "2026-12-26T10:00:00.000Z",
      seed: 2026,
      mode: "full",
      sections: shuffled,
      elapsed_seconds: 4100.6,
    });
    expect(result.sections.map((s) => s.section)).toEqual([...EXAM_SECTION_ORDER]);
    expect(result.overall_band).toBe(overallBandFromSections(sections.map((s) => s.band)));
    expect(result.comparable_score).toBe(comparableScoreFromBand(result.overall_band!));
    expect(result.mode).toBe("full");
    expect(result.section_only).toBeUndefined();
    expect(result.elapsed_seconds).toBe(4101);
    expect(result.blueprint_version).toBe(BLUEPRINT_VERSION);
    expect(result.disclaimer).toBe(EXAM_DISCLAIMER);
    expect(result.sections[0]!.band).toBe(6);
    expect(result.sections[1]!.band).toBe(6);
  });

  it("keeps only the chosen section and reports no full-exam overall for section practice", () => {
    const sections = allSections();
    const result = finalizeExamResult({
      id: "exam-2",
      created_at: "2026-12-26T10:00:00.000Z",
      seed: 2026,
      mode: "section",
      section_only: "speaking",
      sections,
      elapsed_seconds: 300,
    });
    expect(result.sections.map((s) => s.section)).toEqual(["speaking"]);
    expect(result.overall_band).toBe(sections[3]!.band);
    expect(result.comparable_score).toBe(comparableScoreFromBand(result.overall_band!));
    expect(result.section_only).toBe("speaking");
  });
});

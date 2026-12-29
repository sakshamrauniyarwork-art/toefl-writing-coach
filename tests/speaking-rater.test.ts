import { describe, expect, it } from "vitest";
import { gradeWithBuiltin } from "@/lib/builtin-grader";
import { matchedInterviewKeywords, wordEditDistance, lcsLength, evaluateSpeakingItem } from "@/lib/speaking-rater";
import { INTERVIEW_SET_BANK, LISTEN_REPEAT_BANK } from "@/lib/speaking-bank";

const repeatItem = LISTEN_REPEAT_BANK[0]!;
const interviewQuestion = INTERVIEW_SET_BANK[0]!.questions[0]!;

describe("speaking rater helpers", () => {
  it("computes word-level edit distance", () => {
    expect(wordEditDistance([], [])).toBe(0);
    expect(wordEditDistance(["a", "b"], ["a", "b"])).toBe(0);
    expect(wordEditDistance([], ["a", "b", "c"])).toBe(3);
    expect(wordEditDistance(["a", "b", "c"], [])).toBe(3);
    expect(wordEditDistance(["a", "b", "c"], ["a", "x", "c"])).toBe(1);
    expect(wordEditDistance(["a", "b", "c"], ["a", "b", "c", "d"])).toBe(1);
    expect(wordEditDistance(["a", "b", "c", "d"], ["b", "c", "d"])).toBe(1);
    expect(wordEditDistance(["a", "b"], ["b", "a"])).toBe(2);
  });

  it("computes longest common subsequence length", () => {
    expect(lcsLength([], ["a"])).toBe(0);
    expect(lcsLength(["a", "b", "c"], ["a", "b", "c"])).toBe(3);
    expect(lcsLength(["a", "b", "c"], ["a", "c"])).toBe(2);
    expect(lcsLength(["a", "b", "c"], ["c", "b", "a"])).toBe(1);
    expect(lcsLength(["the", "library", "will", "close"], ["the", "library", "closes"])).toBe(2);
  });

  it("matches curated interview keywords, including inflected forms, once each", () => {
    const keywords = ["research", "environment", "prepare", "topic"];
    expect(
      matchedInterviewKeywords(
        "I want to research environmental science, and I prepared by reading about the topic. The topic matters.",
        keywords,
      ),
    ).toBe(4);
    expect(matchedInterviewKeywords("I like pizza and video games.", keywords)).toBe(0);
    expect(matchedInterviewKeywords("", keywords)).toBe(0);
    expect(matchedInterviewKeywords("research research research", ["research"])).toBe(1);
  });
});

describe("Listen and Repeat evaluation", () => {
  it("gives a full 5 to an exact repeat at a natural pace", () => {
    const words = repeatItem.text.split(/\s+/).length;
    const duration = Math.max(1, Math.round((words / 140) * 60));
    const feedback = evaluateSpeakingItem({
      task_type: "listen_repeat",
      prompt: repeatItem.text,
      transcript: repeatItem.text,
      duration_seconds: duration,
      model_answer: repeatItem.text,
    });
    expect(feedback.score).toBe(5);
    expect(feedback.dimensions.map((d) => d.name)).toEqual([
      "Accuracy",
      "Completeness",
      "Intelligibility estimate",
    ]);
    expect(feedback.dimensions.map((d) => d.score)).toEqual([5, 5, 5]);
    expect(feedback.strengths.length).toBeGreaterThan(0);
    expect(feedback.strengths.length).toBeLessThanOrEqual(3);
    expect(feedback.improvements.length).toBeLessThanOrEqual(3);
    expect(feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
    expect(feedback.improvement_feedback.length).toBeLessThanOrEqual(4);
    for (const line of feedback.improvement_feedback) {
      expect(line.startsWith("To keep your score at 5, ")).toBe(true);
    }
    expect(feedback.model_answer).toBe(`Target sentence: ${repeatItem.text}`);
  });

  it("caps fragments and wrong wordings strictly below full credit", () => {
    const targetWords = repeatItem.text.split(/\s+/);
    const fragment = targetWords.slice(0, 4).join(" ");
    const feedback = evaluateSpeakingItem({
      task_type: "listen_repeat",
      prompt: repeatItem.text,
      transcript: fragment,
      duration_seconds: 2,
      model_answer: repeatItem.text,
    });
    expect(feedback.score).toBeLessThanOrEqual(2);
    expect(feedback.score).toBeGreaterThanOrEqual(1);
    expect(feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
    expect(feedback.improvement_feedback.length).toBeLessThanOrEqual(4);
    expect(feedback.improvement_feedback[0]).toMatch(/^To raise your score from \d to \d, /);
    expect(feedback.improvements.length).toBeGreaterThan(0);
    expect(feedback.dimensions.every((d) => d.score >= 0 && d.score <= 5)).toBe(true);

    const reversed = [...targetWords].reverse().join(" ");
    const reversedFeedback = evaluateSpeakingItem({
      task_type: "listen_repeat",
      prompt: repeatItem.text,
      transcript: reversed,
      duration_seconds: 3,
      model_answer: repeatItem.text,
    });
    expect(reversedFeedback.score).toBeLessThanOrEqual(2);
  });

  it("scores an empty repeat 0 and explains exactly what to do", () => {
    const feedback = evaluateSpeakingItem({
      task_type: "listen_repeat",
      prompt: repeatItem.text,
      transcript: "   ",
      duration_seconds: 0,
      model_answer: repeatItem.text,
    });
    expect(feedback.score).toBe(0);
    expect(feedback.dimensions.map((d) => d.score)).toEqual([0, 0, 0]);
    expect(feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
    for (const line of feedback.improvement_feedback) {
      expect(line.startsWith("To raise your score from 0 to 1, ")).toBe(true);
    }
  });
});

describe("Take an Interview evaluation", () => {
  it("rewards a developed, on-topic answer built from the question's key ideas", () => {
    const answer =
      "For my paper, I am considering how street trees affect summer temperatures in my city. I became interested in this topic because my neighborhood planted trees along busy roads last year, and I want to find out whether those blocks are actually cooler. For example, I could measure air temperature on two streets, one with shade and one without, and compare the results. This research matters because cities need inexpensive ways to protect people during heat waves.";
    const feedback = evaluateSpeakingItem({
      task_type: "interview",
      prompt: interviewQuestion.question,
      keywords: interviewQuestion.keywords,
      hint: interviewQuestion.hint,
      transcript: answer,
      duration_seconds: 32,
      model_answer: interviewQuestion.model_answer,
    });
    expect(feedback.score).toBeGreaterThanOrEqual(4);
    expect(feedback.score).toBeLessThanOrEqual(5);
    expect(feedback.dimensions.map((d) => d.name)).toEqual([
      "Topic development",
      "Delivery and coherence",
      "Language use",
    ]);
    expect(feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
    expect(feedback.improvement_feedback.length).toBeLessThanOrEqual(4);
    const prefix = feedback.score >= 5 ? "To keep your score at 5, " : `To raise your score from ${feedback.score} to ${feedback.score + 1}, `;
    for (const line of feedback.improvement_feedback) {
      expect(line.startsWith(prefix)).toBe(true);
    }
    expect(feedback.model_answer).toBe(interviewQuestion.model_answer);
    expect(feedback.dimensions.find((d) => d.name === "Delivery and coherence")?.comment).toMatch(/Pace and pronunciation need audio/);
  });

  it("caps short or off-topic answers and empty answers at 0", () => {
    const shortFeedback = evaluateSpeakingItem({
      task_type: "interview",
      prompt: interviewQuestion.question,
      keywords: interviewQuestion.keywords,
      transcript: "I don't know.",
      duration_seconds: 2,
      model_answer: interviewQuestion.model_answer,
    });
    expect(shortFeedback.score).toBeLessThanOrEqual(1);

    const keywordOnly = evaluateSpeakingItem({
      task_type: "interview",
      prompt: interviewQuestion.question,
      keywords: interviewQuestion.keywords,
      transcript: "I am considering a topic for my paper and my research project because it is interesting.",
      duration_seconds: 6,
      model_answer: interviewQuestion.model_answer,
    });
    expect(keywordOnly.score).toBeLessThanOrEqual(3);

    const empty = evaluateSpeakingItem({
      task_type: "interview",
      prompt: interviewQuestion.question,
      keywords: interviewQuestion.keywords,
      transcript: "",
      duration_seconds: 0,
      model_answer: interviewQuestion.model_answer,
    });
    expect(empty.score).toBe(0);
    expect(empty.improvement_feedback.length).toBeGreaterThanOrEqual(2);
    expect(empty.improvement_feedback[0]!.startsWith("To raise your score from 0 to 1, ")).toBe(true);
    expect(empty.improvements.length).toBeGreaterThan(0);
  });
});

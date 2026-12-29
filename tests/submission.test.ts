import { describe, expect, it } from "vitest";
import { DISCUSSION_MIN_WORDS, MAX_RESPONSE_WORDS } from "@/lib/constants";
import { countWords } from "@/lib/words";
import { enforceCaps } from "@/lib/grading";
import { feedbackSchema, gradeRequestSchema } from "@/lib/schemas";
import type { DiscussionPrompt, Feedback } from "@/lib/types";

const discussionPrompt: DiscussionPrompt = {
  type: "discussion",
  course: "Introduction to Urban Planning",
  professor_post: "Should cities invest more in protected bicycle lanes than in expanding car parking? Why?",
  student_posts: [
    { name: "Maya", post: "I would prioritize bicycle lanes because they make short trips safer and reduce congestion in dense neighborhoods during rush hours." },
    { name: "Owen", post: "I think parking expansion matters more because commuters from suburbs have few transit options and rely on reliable car access." },
  ],
  difficulty: "standard",
  time_limit_seconds: 600,
  min_words: 100,
};

function baseFeedback(overrides: Partial<Feedback> = {}): Feedback {
  return {
    task_type: "discussion",
    score: 5,
    score_label: "Fully successful",
    criteria: [
      { name: "Position and support", score: 5, comment: "Strong.", evidence: "none" },
      { name: "Engagement with peers", score: 5, comment: "Strong.", evidence: "none" },
      { name: "Elaboration", score: 5, comment: "Strong.", evidence: "none" },
      { name: "Language use", score: 5, comment: "Strong.", evidence: "none" },
    ],
    instruction_check: [],
    strengths: ["Clear position.", "Concrete reasons."],
    priority_fixes: ["Keep elaborating.", "Cite a local example.", "Check commas."],
    improvement_feedback: [
      "To keep your score at 5, add one more concrete example from your own city.",
      "To keep your score at 5, vary how your second and third sentences begin.",
    ],
    corrections: [],
    vocabulary_upgrades: [],
    model_response: "I agree with Maya that protected lanes offer the best return for dense urban streets...",
    word_count: 120,
    next_focus: "Keep building two concrete reasons per post.",
    disclaimer: "Practice estimate, not an official ETS score.",
    ...overrides,
  };
}

describe("discussion 100-word submit check", () => {
  it("flags a 99-word response and allows a 100-word response", () => {
    const ninetyNine = Array.from({ length: 99 }, () => "word").join(" ");
    const oneHundred = Array.from({ length: 100 }, () => "word").join(" ");
    expect(countWords(ninetyNine) < DISCUSSION_MIN_WORDS).toBe(true);
    expect(countWords(oneHundred) < DISCUSSION_MIN_WORDS).toBe(false);
    expect(
      enforceCaps(baseFeedback(), discussionPrompt, ninetyNine).score,
    ).toBeLessThanOrEqual(3);
    expect(
      enforceCaps(baseFeedback(), discussionPrompt, oneHundred).score,
    ).toBe(5);
  });

  it("caps responses with no peer engagement at 3", () => {
    const long = Array.from({ length: 120 }, () => "word").join(" ");
    const noEngagement = baseFeedback();
    noEngagement.criteria[1]!.score = 1;
    expect(enforceCaps(noEngagement, discussionPrompt, long).score).toBe(3);
  });

  it("caps a response with two weak criteria at 2 and one weak criterion at 3", () => {
    const long = Array.from({ length: 120 }, () => "word").join(" ");
    const twoWeak = baseFeedback();
    twoWeak.criteria[0]!.score = 2;
    twoWeak.criteria[2]!.score = 2;
    expect(enforceCaps(twoWeak, discussionPrompt, long).score).toBe(2);

    const oneWeak = baseFeedback();
    oneWeak.criteria[3]!.score = 2;
    expect(enforceCaps(oneWeak, discussionPrompt, long).score).toBe(3);
  });

  it("caps an email with a partly covered instruction at 3 and a short email at 2", () => {
    const emailPrompt: import("@/lib/types").EmailPrompt = {
      type: "email",
      category: "request an extension",
      setting: "academic",
      recipient: "Professor Lindqvist",
      situation: "You were ill and cannot finish the lab report due Monday.",
      instructions: [
        "Explain why you need an extension.",
        "Request a specific new deadline.",
        "Describe what parts of the report are already finished.",
      ],
      difficulty: "standard",
      time_limit_seconds: 420,
    };
    const emailFeedback: Feedback = {
      ...baseFeedback(),
      task_type: "email",
      criteria: ["Task completion", "Social conventions", "Organization", "Language use"].map((name) => ({
        name,
        score: 4,
        comment: "Solid.",
        evidence: "none",
      })),
      instruction_check: [
        { instruction: emailPrompt.instructions[0], status: "full", comment: "Covered." },
        { instruction: emailPrompt.instructions[1], status: "full", comment: "Covered." },
        { instruction: emailPrompt.instructions[2], status: "partial", comment: "Thin." },
      ],
    };
    const longEmail = Array.from({ length: 90 }, (_, i) => `word${i % 20}`).join(" ");
    const capped = enforceCaps(emailFeedback, emailPrompt, `${longEmail} Dear Professor Lindqvist, Sincerely, Alex`);
    expect(capped.score).toBe(3);
    expect(capped.improvement_feedback.every((line) => line.startsWith("To raise your score from 3 to 4, "))).toBe(true);

    const full = { ...emailFeedback, instruction_check: emailFeedback.instruction_check.map((c) => ({ ...c, status: "full" as const })) };
    expect(enforceCaps(full, emailPrompt, `${longEmail} Dear Professor Lindqvist, Sincerely, Alex`).score).toBe(4);
    expect(enforceCaps(full, emailPrompt, "Dear Professor Lindqvist, I need more time. Thank you, Alex").score).toBe(2);
  });

  it("caps copied responses at 2", () => {
    const copied = "Should cities invest more in protected bicycle lanes than in expanding car parking? Why? Maya I would prioritize bicycle lanes because they make short trips safer and reduce congestion in dense neighborhoods during rush hours. Owen I think parking expansion matters more because commuters from suburbs have few transit options and rely on reliable car access.";
    expect(enforceCaps(baseFeedback(), discussionPrompt, copied).score).toBeLessThanOrEqual(2);
  });

  it("accepts exactly 1200 words and rejects 1201 at the request boundary", () => {
    const atLimit = Array.from({ length: MAX_RESPONSE_WORDS }, () => "word").join(" ");
    const overLimit = Array.from({ length: MAX_RESPONSE_WORDS + 1 }, () => "word").join(" ");
    const req = {
      prompt: discussionPrompt,
      time_used_seconds: 300,
      time_limit_seconds: 600,
    };
    expect(gradeRequestSchema.safeParse({ ...req, response: atLimit }).success).toBe(true);
    expect(gradeRequestSchema.safeParse({ ...req, response: overLimit }).success).toBe(false);
    expect(feedbackSchema.safeParse(baseFeedback()).success).toBe(true);
  });
});

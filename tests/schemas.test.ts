import { describe, expect, it } from "vitest";
import {
  emailPromptSchema,
  discussionPromptSchema,
  feedbackSchema,
  gradeRequestSchema,
  generatePromptRequestSchema,
} from "@/lib/schemas";
import type { Feedback } from "@/lib/types";

const validEmail = {
  type: "email",
  category: "request an extension",
  setting: "academic",
  recipient: "Professor Lindqvist",
  situation: "You have been ill for three days and cannot finish the lab report due on Monday evening.",
  instructions: [
    "Explain why you need more time to complete the report.",
    "Request a specific new deadline of Wednesday at 5 p.m.",
    "Describe what parts of the experiment are already finished.",
  ],
  difficulty: "standard",
  time_limit_seconds: 420,
};

const validDiscussion = {
  type: "discussion",
  course: "Introduction to Urban Planning",
  professor_post: "Should cities invest more in protected bicycle lanes than in expanding car parking? Why?",
  student_posts: [
    {
      name: "Maya",
      post: "I would prioritize bicycle lanes because they make short trips safer and reduce congestion in dense neighborhoods during rush hours.",
    },
    {
      name: "Owen",
      post: "I think parking expansion matters more because commuters from suburbs have few transit options and rely on reliable car access.",
    },
  ],
  difficulty: "standard",
  time_limit_seconds: 600,
  min_words: 100,
};

function validFeedback(task: "email" | "discussion"): Feedback {
  return {
    task_type: task,
    score: 3,
    score_label: "Partly successful",
    criteria: (task === "email"
      ? ["Task completion", "Social conventions", "Organization", "Language use"]
      : ["Position and support", "Engagement with peers", "Elaboration", "Language use"]
    ).map((name) => ({ name, score: 3, comment: "Reasonable but needs more detail.", evidence: "none" })),
    instruction_check: task === "email"
      ? [
          { instruction: "Explain why", status: "full", comment: "Covered." },
          { instruction: "Request a date", status: "partial", comment: "Vague." },
          { instruction: "Describe progress", status: "missing", comment: "Absent." },
        ]
      : [],
    strengths: ["Clear purpose.", "Polite tone."],
    priority_fixes: ["Add a specific date.", "Cover the third instruction.", "Vary sentences."],
    improvement_feedback: [
      "To raise your score from 3 to 4, cover instruction 3 with a specific detail.",
      "To raise your score from 3 to 4, add a precise day and time for the new deadline.",
    ],
    score_limiter: "Task completion",
    corrections: [{ original: "i want", corrected: "I would like", rule: "Use a polite request form." }],
    vocabulary_upgrades: [{ original: "good", upgrade: "beneficial", example: "This policy is beneficial." }],
    model_response: "Dear Professor Lindqvist, I am writing to ask whether I could submit my lab report two days late because I was ill...",
    word_count: 120,
    next_focus: "Always include a specific date in requests.",
    disclaimer: "Practice estimate, not an official ETS score.",
  };
}

describe("schema validation", () => {
  it("accepts valid prompts", () => {
    expect(emailPromptSchema.safeParse(validEmail).success).toBe(true);
    expect(discussionPromptSchema.safeParse(validDiscussion).success).toBe(true);
    expect(
      generatePromptRequestSchema.safeParse({ task_type: "email", seed: 42 }).success,
    ).toBe(true);
  });

  it("rejects email instructions that do not start with a distinct action verb", () => {
    const bad = emailPromptSchema.safeParse({
      ...validEmail,
      instructions: [
        "Explain the reason.",
        "Explain the schedule.",
        "Tell me about the lab.",
      ],
    });
    expect(bad.success).toBe(false);
  });

  it("rejects professor posts without a question", () => {
    const bad = discussionPromptSchema.safeParse({
      ...validDiscussion,
      professor_post: "Cities should invest in bicycle lanes.",
    });
    expect(bad.success).toBe(false);
  });

  it("accepts valid feedback and rejects wrong criteria, labels, or fix count", () => {
    expect(feedbackSchema.safeParse(validFeedback("email")).success).toBe(true);
    expect(feedbackSchema.safeParse(validFeedback("discussion")).success).toBe(true);

    const wrongCriteria = validFeedback("email");
    wrongCriteria.criteria = validFeedback("discussion").criteria;
    expect(feedbackSchema.safeParse(wrongCriteria).success).toBe(false);

    const wrongLabel = validFeedback("email");
    wrongLabel.score_label = "Fully successful";
    expect(feedbackSchema.safeParse(wrongLabel).success).toBe(false);

    const wrongFixes = validFeedback("email");
    wrongFixes.priority_fixes = ["Only one fix."];
    expect(feedbackSchema.safeParse(wrongFixes).success).toBe(false);
  });

  it("validates the grading request shape", () => {
    expect(
      gradeRequestSchema.safeParse({
        prompt: validEmail,
        response: "Dear Professor Lindqvist, ...",
        time_used_seconds: 200,
        time_limit_seconds: 420,
      }).success,
    ).toBe(true);
    expect(
      gradeRequestSchema.safeParse({
        prompt: validEmail,
        response: "   ",
        time_used_seconds: 1,
        time_limit_seconds: 420,
      }).success,
    ).toBe(false);
  });
});

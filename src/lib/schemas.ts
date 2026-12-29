import { z } from "zod";
import { EMAIL_CATEGORIES, DISCUSSION_TOPICS } from "./types";
import {
  EMAIL_ACTION_VERBS,
  EMAIL_CRITERIA,
  DISCUSSION_CRITERIA,
  EMAIL_TIME_LIMIT_SECONDS,
  DISCUSSION_TIME_LIMIT_SECONDS,
  DISCUSSION_MIN_WORDS,
  MAX_RESPONSE_WORDS,
} from "./constants";
import { countWords } from "./words";

const difficultySchema = z.enum(["standard", "hard"]);
const scoreSchema = z.number().int().min(0).max(5);
const labelSchema = z.enum([
  "Fully successful",
  "Generally successful",
  "Partly successful",
  "Limited",
  "Unsuccessful",
  "No credit",
]);

const verbPattern = new RegExp(`^(${EMAIL_ACTION_VERBS.join("|")})\\b`, "i");

export const emailPromptSchema = z.object({
  type: z.literal("email"),
  category: z.enum(EMAIL_CATEGORIES),
  setting: z.enum(["academic", "social"]),
  recipient: z.string().trim().min(2).max(80),
  situation: z.string().trim().min(40).max(900),
  instructions: z
    .tuple([z.string(), z.string(), z.string()])
    .superRefine((items, ctx) => {
      const verbs: string[] = [];
      items.forEach((item, i) => {
        if (!verbPattern.test(item.trim())) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [i],
            message: `Instruction ${i + 1} must start with an action verb (${EMAIL_ACTION_VERBS.join(", ")}).`,
          });
        } else {
          verbs.push(item.trim().split(/\s+/)[0]!.toLowerCase());
        }
      });
      if (new Set(verbs).size < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "The three instructions must have different action verbs / functions.",
        });
      }
    }),
  difficulty: difficultySchema,
  time_limit_seconds: z.literal(EMAIL_TIME_LIMIT_SECONDS),
});

export const studentPostSchema = z.object({
  name: z.string().trim().min(1).max(60),
  post: z.string().trim().min(60).max(900),
});

export const discussionPromptSchema = z.object({
  type: z.literal("discussion"),
  course: z.string().trim().min(3).max(120),
  professor_post: z
    .string()
    .trim()
    .min(40)
    .max(900)
    .refine((s) => s.includes("?"), "Professor's post must end with an opinion question."),
  student_posts: z.tuple([studentPostSchema, studentPostSchema]).superRefine((posts, ctx) => {
    const a = posts[0].post.trim().toLowerCase();
    const b = posts[1].post.trim().toLowerCase();
    if (a === b || a.slice(0, 80) === b.slice(0, 80)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "The two student posts must take genuinely different positions.",
      });
    }
  }),
  difficulty: difficultySchema,
  time_limit_seconds: z.literal(DISCUSSION_TIME_LIMIT_SECONDS),
  min_words: z.literal(DISCUSSION_MIN_WORDS),
});

export const promptSchema = z.discriminatedUnion("type", [
  emailPromptSchema,
  discussionPromptSchema,
]);

export const promptSummarySchema = z.object({
  type: z.enum(["email", "discussion"]),
  category: z.string().optional(),
  recipient: z.string().optional(),
  topic: z.string().optional(),
  keywords: z.array(z.string()).max(30),
});

export const generatePromptRequestSchema = z.object({
  task_type: z.enum(["email", "discussion"]),
  difficulty: difficultySchema.optional(),
  category: z.string().max(100).optional(),
  recipient: z.string().max(100).optional(),
  topic: z.string().max(100).optional(),
  recent_prompts: z.array(promptSummarySchema).max(30).default([]),
  recent_fingerprints: z.array(z.string().max(400)).max(200).optional(),
  seed: z.number().int().min(0).max(2_147_483_647),
  target_criterion: z.string().max(100).optional(),
});

export const gradeRequestSchema = z.object({
  prompt: promptSchema,
  response: z
    .string()
    .trim()
    .min(1, "Write a response before submitting.")
    .max(30_000)
    .refine((s) => countWords(s) <= MAX_RESPONSE_WORDS, {
      message: `Responses over ${MAX_RESPONSE_WORDS} words cannot be graded.`,
    }),
  time_used_seconds: z.number().int().min(0).max(86_400),
  time_limit_seconds: z.number().int().min(0).max(86_400),
});

const criterionSchema = z.object({
  name: z.string().trim().min(1),
  score: scoreSchema,
  comment: z.string().trim().min(3),
  evidence: z.string().trim().min(1),
});

const feedbackShape = {
  task_type: z.enum(["email", "discussion"]),
  score: scoreSchema,
  score_label: labelSchema,
  criteria: z.array(criterionSchema).min(4).max(4),
  instruction_check: z.array(
    z.object({
      instruction: z.string().trim().min(1),
      status: z.enum(["full", "partial", "missing"]),
      comment: z.string().trim().min(1),
    }),
  ).max(3),
  strengths: z.array(z.string().trim().min(3)).min(2).max(3),
  priority_fixes: z.array(z.string().trim().min(3)).length(3),
  improvement_feedback: z.array(z.string().trim().min(12)).min(2).max(4),
  score_limiter: z.string().trim().min(3).max(80).optional(),
  corrections: z.array(
    z.object({
      original: z.string().trim().min(1),
      corrected: z.string().trim().min(1),
      rule: z.string().trim().min(3),
    }),
  ).max(8),
  vocabulary_upgrades: z.array(
    z.object({
      original: z.string().trim().min(1),
      upgrade: z.string().trim().min(1),
      example: z.string().trim().min(3),
    }),
  ).max(6),
  model_response: z.string().trim().min(40),
  word_count: z.number().int().min(0),
  next_focus: z.string().trim().min(3),
  disclaimer: z.literal("Practice estimate, not an official ETS score."),
  grader: z.enum(["ai", "builtin"]).optional(),
};

export const feedbackSchema = z
  .object(feedbackShape)
  .superRefine((fb, ctx) => {
    const expectedCriteria = fb.task_type === "email" ? EMAIL_CRITERIA : DISCUSSION_CRITERIA;
    const names = fb.criteria.map((c) => c.name);
    if (names.length !== expectedCriteria.length ||
        expectedCriteria.some((name, i) => names[i] !== name)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["criteria"],
        message: `Criteria must be exactly: ${expectedCriteria.join(", ")} in that order.`,
      });
    }
    const expectedLabel = {
      0: "No credit",
      1: "Unsuccessful",
      2: "Limited",
      3: "Partly successful",
      4: "Generally successful",
      5: "Fully successful",
    }[fb.score];
    if (fb.score_label !== expectedLabel) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["score_label"],
        message: `Score label for ${fb.score} must be "${expectedLabel}".`,
      });
    }
    if (fb.task_type === "email" && fb.instruction_check.length !== 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["instruction_check"],
        message: "Email feedback must contain exactly 3 instruction_check items.",
      });
    }
    if (fb.task_type === "discussion" && fb.instruction_check.length !== 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["instruction_check"],
        message: "Discussion feedback must have an empty instruction_check array.",
      });
    }
  });

export type ValidatedGenerateRequest = z.infer<typeof generatePromptRequestSchema>;
export type ValidatedGradeRequest = z.infer<typeof gradeRequestSchema>;

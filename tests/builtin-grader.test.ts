import { describe, expect, it } from "vitest";
import {
  gradeWithBuiltin,
  holisticFromCriteria,
  splitSentences,
} from "@/lib/builtin-grader";
import { DISCUSSION_PROMPT_BANK, EMAIL_PROMPT_BANK } from "@/lib/fallback-prompts";
import { collectPromptText } from "@/lib/grading";
import { getModelResponse } from "@/lib/model-responses";
import { feedbackSchema, gradeRequestSchema } from "@/lib/schemas";
import { copiedPromptShare, countWords } from "@/lib/words";
import type { CriterionResult, Feedback, Prompt } from "@/lib/types";
import { CALIBRATION_SET, discussionPrompt, emailPrompt } from "./fixtures/calibration-set";

function grade(prompt: Prompt, response: string): Feedback {
  return gradeWithBuiltin(
    gradeRequestSchema.parse({
      prompt,
      response,
      time_used_seconds: 240,
      time_limit_seconds: prompt.time_limit_seconds,
    }),
  );
}

/** Every quote the rater reports must be a literal substring of the student text. */
function expectExactQuotes(feedback: Feedback, response: string) {
  for (const criterion of feedback.criteria) {
    if (criterion.evidence !== "none") {
      expect(response.includes(criterion.evidence), `evidence: ${criterion.evidence}`).toBe(true);
    }
  }
  for (const correction of feedback.corrections) {
    expect(response.includes(correction.original), `correction: ${correction.original}`).toBe(true);
  }
  for (const upgrade of feedback.vocabulary_upgrades) {
    expect(response.includes(upgrade.original), `upgrade: ${upgrade.original}`).toBe(true);
  }
}

/** Shape rules from the grading contract, independent of the rater engine. */
function expectContractShape(feedback: Feedback, prompt: Prompt, response: string) {
  expect(feedbackSchema.safeParse(feedback).success).toBe(true);
  expect(feedback.grader).toBe("builtin");
  expect(feedback.disclaimer).toMatch(/practice estimate/i);
  expect(feedback.score).toBeGreaterThanOrEqual(0);
  expect(feedback.score).toBeLessThanOrEqual(5);
  expect(feedback.priority_fixes).toHaveLength(3);
  expect(feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
  expect(feedback.improvement_feedback.length).toBeLessThanOrEqual(4);
  const expectedPrefix =
    feedback.score >= 5
      ? "To keep your score at 5, "
      : `To raise your score from ${feedback.score} to ${feedback.score + 1}, `;
  for (const line of feedback.improvement_feedback) {
    expect(line.startsWith(expectedPrefix), `improvement feedback prefix: ${line}`).toBe(true);
    expect(line.length).toBeGreaterThan(expectedPrefix.length + 15);
  }
  expect(feedback.corrections.length).toBeLessThanOrEqual(8);
  expect(feedback.vocabulary_upgrades.length).toBeLessThanOrEqual(6);
  expect(feedback.word_count).toBe(countWords(response));

  const expectedNames =
    prompt.type === "email"
      ? ["Task completion", "Social conventions", "Organization", "Language use"]
      : ["Position and support", "Engagement with peers", "Elaboration", "Language use"];
  expect(feedback.criteria.map((c) => c.name)).toEqual(expectedNames);
  for (const criterion of feedback.criteria) {
    expect(criterion.score).toBeGreaterThanOrEqual(0);
    expect(criterion.score).toBeLessThanOrEqual(5);
    expect(criterion.comment.length).toBeGreaterThan(0);
    expect(criterion.evidence.length).toBeGreaterThan(0);
  }

  const modelWords = countWords(feedback.model_response);
  expect(modelWords).toBeGreaterThanOrEqual(100);
  expect(modelWords).toBeLessThanOrEqual(150);

  if (prompt.type === "email") {
    expect(feedback.instruction_check.map((c) => c.instruction)).toEqual(prompt.instructions);
  } else {
    expect(feedback.instruction_check).toEqual([]);
  }

  expectExactQuotes(feedback, response);
}

const BANK_PROMPTS: { id: string; prompt: Prompt }[] = [
  ...EMAIL_PROMPT_BANK.map((prompt, i) => ({ id: `E${i + 1}`, prompt })),
  ...DISCUSSION_PROMPT_BANK.map((entry, i) => ({ id: `D${i + 1}`, prompt: entry.prompt })),
];

describe("built-in practice rater — calibration", () => {
  it("scores all 8 calibration responses within ±1 of the target", () => {
    for (const c of CALIBRATION_SET) {
      const feedback = grade(c.prompt, c.response);
      expect(
        Math.abs(feedback.score - c.expected),
        `${c.id}: expected ${c.expected}, got ${feedback.score}`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it("returns schema-valid, contract-shaped feedback for every calibration case", () => {
    for (const c of CALIBRATION_SET) {
      const feedback = grade(c.prompt, c.response);
      expectContractShape(feedback, c.prompt, c.response);
    }
  });

  it("is deterministic", () => {
    const c = CALIBRATION_SET.find((x) => x.id === "discussion-4")!;
    expect(grade(c.prompt, c.response)).toEqual(grade(c.prompt, c.response));
  });
});

describe("built-in practice rater — prompt bank", () => {
  it("gives every authored model response a 100–150 word sample that rates as strong", () => {
    expect(BANK_PROMPTS).toHaveLength(24);
    for (const { id, prompt } of BANK_PROMPTS) {
      const model = getModelResponse(prompt);
      const words = countWords(model);
      expect(words, `${id} model words`).toBeGreaterThanOrEqual(100);
      expect(words, `${id} model words`).toBeLessThanOrEqual(150);

      // The sample must not echo the prompt: otherwise it would trip the
      // >25% copied-response cap when a learner studies it.
      const copied = copiedPromptShare(collectPromptText(prompt), model);
      expect(copied, `${id} copied share`).toBeLessThan(0.2);

      const feedback = grade(prompt, model);
      expectContractShape(feedback, prompt, model);
      expect(feedback.score, `${id} model response score`).toBeGreaterThanOrEqual(4);
    }
  });

  it("marks every instruction as fully covered in each bank email sample", () => {
    for (const [i, prompt] of EMAIL_PROMPT_BANK.entries()) {
      const feedback = grade(prompt, getModelResponse(prompt));
      expect(
        feedback.instruction_check.every((c) => c.status === "full"),
        `E${i + 1}: ${feedback.instruction_check.map((c) => c.status).join(",")}`,
      ).toBe(true);
    }
  });
});

describe("built-in practice rater — hard caps", () => {
  it("caps an email with a missing instruction at 3", () => {
    // Explains the illness but never requests a specific new deadline and
    // never says which parts are already done.
    const response =
      "Dear Professor Lindqvist,\n\nI am writing because I was sick for three days and could not finish the lab assignment. I have worked hard all semester and do not want my grade to suffer because of an illness. I am sure you understand my situation and will allow me to submit the work after I recover. Thank you for your consideration.\n\nSincerely, Alex";
    const feedback = grade(emailPrompt, response);
    expectContractShape(feedback, emailPrompt, response);
    expect(feedback.instruction_check.some((c) => c.status === "missing")).toBe(true);
    expect(feedback.score).toBeLessThanOrEqual(3);
  });

  it("caps a discussion under 100 words at 3", () => {
    const response =
      "In my opinion, cities should invest more in protected bicycle lanes than in expanding car parking. Bicycle lanes are safer for riders and reduce traffic congestion in dense neighborhoods during rush hours. They also encourage people to exercise and reduce pollution. Parking garages are expensive to build and take up valuable space that could be used for housing or parks. For these reasons, I believe bicycle lanes are the better investment for the future.";
    const feedback = grade(discussionPrompt, response);
    expectContractShape(feedback, discussionPrompt, response);
    expect(feedback.word_count).toBeLessThan(100);
    expect(feedback.score).toBeLessThanOrEqual(3);
  });

  it("caps a discussion with no peer engagement at 3 and marks Engagement low", () => {
    const response =
      "I strongly believe that protected bicycle lanes offer cities a higher return than new parking garages. First, physical barriers change behavior in a way that painted stripes cannot. When my city installed a curb-separated lane on Harbor Avenue, cyclist counts rose noticeably while car traffic through the corridor stayed steady, suggesting that safer infrastructure attracts riders without worsening congestion. Second, parking expansion is self-defeating in dense districts because added spaces induce additional trips and fill again by midmorning. Suburban commuters who lack frequent transit cannot simply abandon their cars, yet that problem is better solved by park-and-ride hubs at rail stations than by subsidizing downtown parking. Cities should therefore protect street space for the trips that scale.";
    const feedback = grade(discussionPrompt, response);
    expectContractShape(feedback, discussionPrompt, response);
    expect(feedback.word_count).toBeGreaterThanOrEqual(100);
    const engagement = feedback.criteria.find((c) => c.name === "Engagement with peers")!;
    expect(engagement.score).toBeLessThanOrEqual(2);
    expect(feedback.score).toBeLessThanOrEqual(3);
  });

  it("caps a response that copies more than 25% of the prompt at 2", () => {
    const [maya, owen] = discussionPrompt.student_posts;
    const response = `${discussionPrompt.professor_post} ${maya!.post} ${owen!.post} I agree with both of my classmates on this important question.`;
    expect(copiedPromptShare(collectPromptText(discussionPrompt), response)).toBeGreaterThan(0.25);
    const feedback = grade(discussionPrompt, response);
    expectContractShape(feedback, discussionPrompt, response);
    expect(feedback.score).toBeLessThanOrEqual(2);
  });

  it("gives an off-topic response 0 or 1", () => {
    const response =
      "Baking bread at home is a relaxing hobby that I enjoy every weekend. I mix flour, water, yeast, and salt, then knead the dough for ten minutes until it feels smooth. While it rises, the kitchen fills with a warm and comforting smell. My favorite recipe includes rosemary, garlic, and a little olive oil, and the whole process takes about half a morning. Sharing a fresh loaf with friends always brings a happy smile to their faces.";
    const feedback = grade(discussionPrompt, response);
    expectContractShape(feedback, discussionPrompt, response);
    expect(feedback.score).toBeLessThanOrEqual(1);
  });

  it("gives a non-English response 0", () => {
    const response =
      "Le printemps est ma saison préférée de l'année. Les feuilles des arbres deviennent vertes et les fleurs commencent à pousser dans les parcs. J'aime me promener avec mes amis et boire un chocolat chaud. Beaucoup de familles visitent aussi les fermes pour cueillir des pommes. Pour ces raisons, j'attends toujours le mois d'avril avec impatience.";
    const feedback = grade(discussionPrompt, response);
    expectContractShape(feedback, discussionPrompt, response);
    expect(feedback.score).toBe(0);
  });
});

describe("built-in practice rater — helpers", () => {
  it("splits sentences without breaking on abbreviations or decimals", () => {
    const text =
      "Dear Mr. Alvarez, I can meet at 5 p.m. on Wednesday. The report is 3.5 pages long, e.g. the graph and the table. Please let me know!";
    expect(splitSentences(text)).toEqual([
      "Dear Mr. Alvarez, I can meet at 5 p.m. on Wednesday.",
      "The report is 3.5 pages long, e.g. the graph and the table.",
      "Please let me know!",
    ]);
  });

  it("maps criterion scores to ETS-style holistic levels", () => {
    const criteria = (...scores: number[]): CriterionResult[] =>
      scores.map((score) => ({ name: "x", score, comment: "c", evidence: "none" }));

    expect(holisticFromCriteria(criteria(5, 5, 5, 4))).toBe(5);
    // Mean 4.75 but one criterion below 4 is not a 5.
    expect(holisticFromCriteria(criteria(5, 5, 5, 3))).toBe(4);
    expect(holisticFromCriteria(criteria(4, 4, 4, 4))).toBe(4);
    expect(holisticFromCriteria(criteria(5, 4, 4, 3))).toBe(4);
    // Mean 4.0 but a 2 keeps it below 4.
    expect(holisticFromCriteria(criteria(5, 4, 5, 2))).toBe(3);
    expect(holisticFromCriteria(criteria(3, 3, 3, 3))).toBe(3);
    expect(holisticFromCriteria(criteria(3, 2, 3, 2))).toBe(2);
    // Mean 1.5 is the floor for a 2; mean 1.0 is a 1.
    expect(holisticFromCriteria(criteria(2, 1, 2, 1))).toBe(2);
    expect(holisticFromCriteria(criteria(1, 1, 1, 1))).toBe(1);
    expect(holisticFromCriteria(criteria(1, 1, 0, 0))).toBe(0);
    expect(holisticFromCriteria(criteria(0, 0, 0, 0))).toBe(0);
  });
});

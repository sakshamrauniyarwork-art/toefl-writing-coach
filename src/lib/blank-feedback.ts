import { DISCUSSION_CRITERIA, EMAIL_CRITERIA } from "./constants";
import { withImprovementPrefix } from "./improvement";
import { getModelResponse } from "./model-responses";
import type { Feedback, Prompt } from "./types";

/**
 * Feedback returned when a student leaves an email or discussion response
 * blank. The grading API requires at least one character, so blank responses
 * are scored locally as 0 ("No credit") with the same schema as graded work.
 */
export function blankResponseFeedback(prompt: Prompt): Feedback {
  const isEmail = prompt.type === "email";
  const criteriaNames = isEmail ? EMAIL_CRITERIA : DISCUSSION_CRITERIA;
  const criteria = criteriaNames.map((name) => ({
    name,
    score: 0,
    comment: "No response was submitted, so this criterion was not demonstrated.",
    evidence: "none",
  }));
  const instructionCheck = isEmail
    ? prompt.instructions.map((instruction) => ({
        instruction,
        status: "missing" as const,
        comment: "No response was submitted, so this instruction was not addressed.",
      }))
    : [];

  const improvementFeedback = withImprovementPrefix(0, [
    isEmail
      ? "write a complete email with a greeting, a clear purpose, and a sentence for each of the three instructions; the response was blank."
      : "write an academic discussion post of at least 100 words that states a position and responds to both classmates; the response was blank.",
    isEmail
      ? "include specific details such as a date or a preferred time, and close with a polite sign-off and your name."
      : `support your position with a concrete reason and example, and engage ${prompt.student_posts[0].name} and ${prompt.student_posts[1].name} by name.`,
    "submit before the time limit; a blank answer receives 0 on both writing tasks.",
  ]);

  return {
    task_type: prompt.type,
    score: 0,
    score_label: "No credit",
    criteria,
    instruction_check: instructionCheck,
    strengths: [
      "No response was submitted, so there is nothing to credit for this attempt.",
      "You can still study the model response and try the prompt again in practice.",
    ],
    priority_fixes: [
      isEmail
        ? "Write at least one sentence addressing each of the three instructions."
        : "State your opinion in the first sentence and respond to both classmates by name.",
      isEmail
        ? `Open with a greeting to ${prompt.recipient} and close with a polite sign-off and your name.`
        : "Aim for at least 100 words with one concrete example or reason.",
      "Leave enough time to submit before the time limit; a blank answer cannot be scored.",
    ],
    improvement_feedback: improvementFeedback,
    score_limiter: criteriaNames[0],
    corrections: [],
    vocabulary_upgrades: [],
    model_response: getModelResponse(prompt),
    word_count: 0,
    next_focus: isEmail
      ? "Practice stating the purpose in the first sentence, then cover all three instructions with specific details."
      : "Practice writing a one-sentence position, two reasons, and a response to each classmate in 100–130 words.",
    disclaimer: "Practice estimate, not an official ETS score.",
    grader: "builtin",
  };
}

import { describe, expect, it } from "vitest";
import { gradeWithLlm } from "@/lib/grading";
import { generateValidatedPrompt } from "@/lib/prompts";
import { generatePromptRequestSchema, gradeRequestSchema } from "@/lib/schemas";

const validEmailPrompt = {
  type: "email",
  category: "request information",
  setting: "academic",
  recipient: "library staff",
  situation: "You need to know whether the special collections reading room is open during the winter break.",
  instructions: [
    "Explain why you need this information.",
    "Ask about the opening hours during the break.",
    "Request the name of a contact for reservations.",
  ],
  difficulty: "standard",
  time_limit_seconds: 420,
};

const feedbackJson = JSON.stringify({
  task_type: "email",
  score: 3,
  score_label: "Partly successful",
  criteria: [
    { name: "Task completion", score: 3, comment: "Covered two instructions.", evidence: "I need this" },
    { name: "Social conventions", score: 3, comment: "Polite but plain.", evidence: "Dear library staff" },
    { name: "Organization", score: 3, comment: "Clear order.", evidence: "First" },
    { name: "Language use", score: 3, comment: " understandable.", evidence: "please tell me" },
  ],
  instruction_check: [
    { instruction: "Explain why", status: "full", comment: "Covered." },
    { instruction: "Ask about hours", status: "partial", comment: "Vague." },
    { instruction: "Request a contact", status: "missing", comment: "Absent." },
  ],
  strengths: ["Purpose is clear.", "Polite greeting."],
  priority_fixes: ["Name a contact person.", "Ask about specific dates.", "Vary your sentence openings."],
  improvement_feedback: [
    "To raise your score from 3 to 4, name a specific contact person for reservations.",
    "To raise your score from 3 to 4, give exact opening hours for the break.",
  ],
  score_limiter: "Task completion",
  corrections: [],
  vocabulary_upgrades: [],
  model_response: "Dear Library Staff, I am writing to ask whether the special collections reading room will be open during winter break. I am finishing a research paper on local archives and need access to two original manuscripts before January 10. Could you please confirm the opening hours from December 20 to January 5, and provide the name of the staff member who handles reservations? Thank you for your help. Sincerely, Alex",
  word_count: 40,
  next_focus: "Answer every instruction with a specific detail.",
  disclaimer: "Practice estimate, not an official ETS score.",
});

const promptJson = JSON.stringify(validEmailPrompt);

describe("LLM validation retry", () => {
  it("retries grading once with the validation error appended, then returns valid feedback", async () => {
    const request = gradeRequestSchema.parse({
      prompt: validEmailPrompt,
      response: "Greetings, I am finishing a research project about our town's history and would like to consult several old documents in your collection before the winter break. Could you tell me when the reading room closes for the holidays, what hours it is open next week, and who supervises reservations? I would also appreciate the name of a contact person I can write to. Thank you very much for any guidance you can offer.",
      time_used_seconds: 100,
      time_limit_seconds: 420,
    });
    const calls: string[] = [];
    const feedback = await gradeWithLlm(request, async (messages) => {
      calls.push(messages[0]!.content + "\n" + messages[1]!.content);
      return calls.length === 1 ? "{not json" : feedbackJson;
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("Response was not valid JSON.");
    expect(feedback.score).toBe(3);
    expect(feedback.improvement_feedback.every((line) => line.startsWith("To raise your score from 3 to 4, "))).toBe(true);
  });

  it("shows a friendly error when grading fails validation twice", async () => {
    const request = gradeRequestSchema.parse({
      prompt: validEmailPrompt,
      response: "Dear library staff, please tell me the hours and contact information for reservations.",
      time_used_seconds: 100,
      time_limit_seconds: 420,
    });
    let calls = 0;
    await expect(
      gradeWithLlm(request, async () => {
        calls++;
        return JSON.stringify({ score: 99 });
      }),
    ).rejects.toThrow(/could not grade this response right now/i);
    expect(calls).toBe(2);
  });

  it("retries prompt generation once with the validation error appended", async () => {
    const request = generatePromptRequestSchema.parse({ task_type: "email", seed: 123 });
    const calls: string[] = [];
    const prompt = await generateValidatedPrompt(request, async (messages) => {
      calls.push(messages[0]!.content);
      return calls.length === 1
        ? JSON.stringify({ ...validEmailPrompt, instructions: ["Explain why.", "Explain again.", "Tell me."] })
        : promptJson;
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]).toContain("must start with an action verb");
    expect(prompt.type).toBe("email");
  });
});

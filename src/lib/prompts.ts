import { callLlm, parseJsonSafe } from "./llm";
import { promptSchema, type ValidatedGenerateRequest } from "./schemas";
import { CRITERION_TARGETS } from "./constants";
import { seededPick } from "./dedupe";
import { TOEFL_PROMPT_FORMAT_REFERENCE } from "./toefl-resources";
import { EMAIL_CATEGORIES, DISCUSSION_TOPICS, type Prompt } from "./types";

function formatRecent(request: ValidatedGenerateRequest): string {
  if (request.recent_prompts.length === 0) return "(none yet)";
  return request.recent_prompts
    .map((p, i) => {
      const label = p.category ?? p.topic ?? p.type;
      const recipient = p.recipient ? `; recipient: ${p.recipient}` : "";
      return `${i + 1}. ${p.type} — ${label}${recipient}; keywords: ${p.keywords.join(", ")}`;
    })
    .join("\n");
}

function targetHint(request: ValidatedGenerateRequest): string {
  if (!request.target_criterion) return "";
  const target = CRITERION_TARGETS[request.target_criterion];
  return target
    ? `\n\nThe student specifically needs practice with "${request.target_criterion}". Design the prompt to make that criterion decisive: ${target.hint}.`
    : "";
}

export function buildPromptMessages(request: ValidatedGenerateRequest, validationError?: string) {
  const difficulty = request.difficulty ?? "standard";
  const recent = formatRecent(request);
  const seed = request.seed;

  const system = `You are an original TOEFL iBT Writing prompt author for the 2026 two-task Writing section (Write an Email and Write for an Academic Discussion).
You write prompts that match the OFFICIAL TOEFL task format below, but every scenario, course, name, and question is freshly invented by you.
You NEVER reproduce, closely paraphrase, or imitate wording from any real ETS item, official practice set, or any test-prep website.
Topics must be understandable with no specialized background knowledge, and each prompt must have one clear purpose.
Return ONLY one JSON object. No markdown, no commentary.

${TOEFL_PROMPT_FORMAT_REFERENCE}

Do not reuse these topics, scenarios, or recipients:
${recent}

${validationError ? `Your previous JSON failed schema validation. Fix these exact issues and return corrected JSON only:\n${validationError}\n` : ""}`;

  if (request.task_type === "email") {
    const category = request.category ?? seededPick(EMAIL_CATEGORIES, seed);
    const recipient = request.recipient ?? "";
    const user = `Create ONE ORIGINAL "Write an Email" prompt.
Random seed: ${seed}
Category: ${category}
${recipient ? `Recipient: ${recipient}` : "Choose a fresh recipient from: professor, teaching assistant, dean's office, library staff, dormitory manager, study-abroad advisor, classmate, group project partner, club president, employer, landlord, bookstore, campus IT help desk, conference organizer."}
Difficulty: ${difficulty}

Rules:
- "situation": 2–4 sentences of plain English describing a concrete, real-world academic or social context in which the student would actually send this email (40–350 characters). It must be answerable with no specialized background knowledge.
- "instructions": EXACTLY 3 strings. Each starts with a different action verb from: Explain, Describe, Ask, Request, Suggest, Propose, Apologize, Recommend, Invite, Decline, Thank, Offer. The 3 functions must differ. At least one instruction must require a specific detail (a date, number, reason, or example). Do not mention "three instructions" or number them inside the strings.
- Standard: everyday vocabulary, one clear recipient, B1–B2 reading level.
- Hard: two people or groups involved AND a tone challenge (e.g., complaining to a professor, declining a senior colleague), C1 reading level.
- "setting": "academic" or "social". "difficulty": "${difficulty}". "time_limit_seconds": 420.
- Invent a specific person name or office (e.g., "Professor Lindqvist", "the housing office").

Return JSON matching exactly:
{"type":"email","category":"<one of the 12 categories>","setting":"academic|social","recipient":"...","situation":"...","instructions":["Explain ...","Request ...","Suggest ..."],"difficulty":"${difficulty}","time_limit_seconds":420}${targetHint(request)}`;
    return { system, user };
  }

  const topic = request.topic ?? seededPick(DISCUSSION_TOPICS, seed);
  const user = `Create ONE ORIGINAL "Write for an Academic Discussion" prompt.
Random seed: ${seed}
Topic area: ${topic}
Difficulty: ${difficulty}
The student must be able to answer by expressing and supporting their own opinion and making a contribution to the discussion.

Rules:
- "course": a plausible invented course title related to the topic (e.g., "Introduction to Public Health").
- "professor_post": 1–3 sentences ending with a question that asks for an opinion or preference, NOT a fact, and can be answered from everyday experience with no specialized background knowledge. Vary question type: yes/no with reasons, choose between two options, or open-ended.
- "student_posts": exactly two objects with "name" (invented first name) and "post" (2–4 sentences, 60–350 characters). Post 1 takes Position A with one reason; Post 2 takes a genuinely different Position B with one reason. Neither is a straw man; both are reasonable. Use plain, natural student language that the test taker can respond to by expressing and supporting their own opinion and contributing to the discussion.
- Standard: accessible academic wording, concrete tradeoff.
- Hard: a more abstract question or a subtle tradeoff.
- "difficulty": "${difficulty}", "time_limit_seconds": 600, "min_words": 100.

Return JSON matching exactly:
{"type":"discussion","course":"...","professor_post":"...?","student_posts":[{"name":"...","post":"..."},{"name":"...","post":"..."}],"difficulty":"${difficulty}","time_limit_seconds":600,"min_words":100}${targetHint(request)}`;
  return { system, user };
}

export type PromptLlmCall = (messages: { role: "system" | "user"; content: string }[]) => Promise<string>;

/** One generation attempt with a single validation-error-fed retry. */
export async function generateValidatedPrompt(
  request: ValidatedGenerateRequest,
  llmCall: PromptLlmCall = (messages) => callLlm("question", messages, {
    jsonMode: true,
    temperature: 0.95,
    maxTokens: 900,
  }),
): Promise<Prompt> {
  let validationError: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const messages = buildPromptMessages(request, validationError);
    const raw = await llmCall([
      { role: "system", content: messages.system },
      { role: "user", content: messages.user },
    ]);
    let parsedJson: unknown;
    try {
      parsedJson = parseJsonSafe(raw);
    } catch {
      validationError = "Response was not valid JSON.";
      continue;
    }
    const parsed = promptSchema.safeParse(parsedJson);
    if (parsed.success) {
      if (parsed.data.type !== request.task_type) {
        validationError = `Expected type "${request.task_type}" but got "${parsed.data.type}".`;
        continue;
      }
      if (request.difficulty && parsed.data.difficulty !== request.difficulty) {
        validationError = `Expected difficulty "${request.difficulty}" but got "${parsed.data.difficulty}".`;
        continue;
      }
      return parsed.data;
    }
    validationError = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
      .join("\n");
  }
  throw new Error("The prompt generator could not produce a valid prompt. Please try again.");
}

/**
 * Generates a prompt, checks keyword overlap against the 30 most recent
 * summaries, and regenerates once if overlap exceeds 40%.
 */
export async function generateUniquePrompt(
  request: ValidatedGenerateRequest,
  isOverlap: (prompt: Prompt) => boolean = () => false,
): Promise<Prompt> {
  const first = await generateValidatedPrompt(request);
  if (!isOverlap(first)) return first;
  const second = await generateValidatedPrompt({
    ...request,
    seed: (request.seed + 7919) % 2_147_483_647,
  });
  return second;
}

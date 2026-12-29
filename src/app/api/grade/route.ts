import { NextResponse } from "next/server";
import { gradeRequestSchema, type ValidatedGradeRequest } from "@/lib/schemas";
import { gradeWithLlm } from "@/lib/grading";
import { gradeWithBuiltin } from "@/lib/builtin-grader";
import { countWords } from "@/lib/words";
import { MAX_RESPONSE_WORDS } from "@/lib/constants";
import { getCachedGrade, gradeCacheKey, setCachedGrade } from "@/lib/grade-cache";
import { checkRateLimit, getClientIp, pruneRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BUILTIN_NOTICE =
  "Graded by the built-in practice rater because AI grading is not configured on this server. It is a rule-based practice estimate, not an official ETS score. Add LLM_API_KEY and GRADING_MODEL to .env.local and restart to enable the AI grader.";

const FALLBACK_NOTICE =
  "The AI grader was temporarily unavailable, so the built-in practice rater graded this response. It is a rule-based practice estimate, not an official ETS score. Try submitting again later for AI feedback.";

function isLlmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY && process.env.GRADING_MODEL);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  pruneRateLimit();
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many grading requests. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = gradeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid grading request.", details: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }

  const { prompt, response, time_used_seconds, time_limit_seconds } = parsed.data;
  const wordCount = countWords(response);
  if (wordCount > MAX_RESPONSE_WORDS) {
    return NextResponse.json(
      { error: `Responses over ${MAX_RESPONSE_WORDS} words cannot be graded.` },
      { status: 400 },
    );
  }

  const gradeRequest: ValidatedGradeRequest = {
    prompt,
    response,
    time_used_seconds,
    time_limit_seconds,
  };

  // Cache keys include the grading engine, so a cached built-in report is
  // never served after the server is configured for AI grading (and vice versa).
  // Timing metadata is excluded because it does not affect feedback.
  let notice: string | undefined;

  if (isLlmConfigured()) {
    const key = gradeCacheKey(prompt, response, "ai");
    const cached = getCachedGrade(key);
    if (cached) {
      return NextResponse.json({ feedback: cached, source: "ai", cached: true });
    }
    try {
      const feedback = await gradeWithLlm(gradeRequest);
      setCachedGrade(key, feedback);
      return NextResponse.json({ feedback, source: "ai" });
    } catch (error) {
      // Any AI failure (config, provider, timeout, validation) falls back to the
      // built-in rater so the student still receives actionable feedback.
      // Never log the error message itself; it may echo student text.
      if (!(error instanceof Error) || !(error.name === "LlmError" || error.name === "LlmConfigError")) {
        console.error("[grade] llm_grading_failed_fallback");
      }
      notice = FALLBACK_NOTICE;
    }
  } else {
    notice = BUILTIN_NOTICE;
  }

  const builtinKey = gradeCacheKey(prompt, response, "builtin");
  const cachedBuiltin = getCachedGrade(builtinKey);
  if (cachedBuiltin) {
    return NextResponse.json({
      feedback: cachedBuiltin,
      source: "builtin",
      notice,
      cached: true,
    });
  }

  // Deterministic synchronous heuristic rater: no network, no API key, and no
  // student text leaves the server.
  const feedback = gradeWithBuiltin(gradeRequest);
  setCachedGrade(builtinKey, feedback);
  return NextResponse.json({ feedback, source: "builtin", notice });
}

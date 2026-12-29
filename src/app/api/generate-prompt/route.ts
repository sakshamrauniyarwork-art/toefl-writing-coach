import { NextResponse } from "next/server";
import { generateUniquePrompt } from "@/lib/prompts";
import { generatePromptRequestSchema } from "@/lib/schemas";
import { hasSignificantOverlap } from "@/lib/dedupe";
import { LlmConfigError, LlmError } from "@/lib/llm";
import { pickBuiltinPrompt } from "@/lib/fallback-prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function builtinResponse(
  parsed: ReturnType<typeof generatePromptRequestSchema.parse>,
  notice: string,
) {
  const prompt = pickBuiltinPrompt(
    {
      task_type: parsed.task_type,
      category: parsed.category,
      topic: parsed.topic,
      difficulty: parsed.difficulty,
      seed: parsed.seed,
    },
    parsed.recent_prompts,
    parsed.recent_fingerprints?.map((fingerprint) => ({ fingerprint, created_at: "" })) ?? [],
  );
  if (!prompt) {
    return NextResponse.json(
      { error: "No prompt is available right now. Please try again." },
      { status: 500 },
    );
  }
  return NextResponse.json({ prompt, source: "builtin", notice });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = generatePromptRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid prompt request.", details: parsed.error.issues.map((i) => i.message) },
      { status: 400 },
    );
  }

  // If the server has no LLM configuration, serve a built-in original prompt
  // instead of failing with "service unavailable", so practice can continue.
  if (parsed.data && !process.env.LLM_API_KEY) {
    return builtinResponse(
      parsed.data,
      "Showing a built-in original prompt: the AI prompt generator is not configured yet. Add LLM_API_KEY and QUESTION_MODEL to .env.local, then restart to unlock unlimited fresh prompts.",
    );
  }

  // Mix the client's random seed with server entropy so two simultaneous
  // requests with the same seed still produce different prompts.
  const seed = (parsed.data.seed + Math.floor(Math.random() * 2_000_000_000)) % 2_147_483_647;
  const fingerprints = (parsed.data.recent_fingerprints ?? []).map((fingerprint) => ({
    fingerprint,
    created_at: "",
  }));

  try {
    const prompt = await generateUniquePrompt(
      { ...parsed.data, seed },
      (candidate) => hasSignificantOverlap(candidate, parsed.data.recent_prompts, fingerprints),
    );
    return NextResponse.json({ prompt, source: "ai" });
  } catch (error) {
    if (error instanceof LlmConfigError) {
      return builtinResponse(
        parsed.data,
        `Showing a built-in original prompt: ${error.message}`,
      );
    }
    if (error instanceof LlmError) {
      // Provider/network failure: keep the student practicing with a built-in prompt.
      return builtinResponse(
        parsed.data,
        "Showing a built-in original prompt because the AI prompt generator is temporarily unreachable. Check the server LLM settings and try again later for unlimited fresh prompts.",
      );
    }
    return builtinResponse(
      parsed.data,
      "Showing a built-in original prompt because the AI prompt generator could not produce a valid prompt this time. Try New prompt again for another attempt.",
    );
  }
}

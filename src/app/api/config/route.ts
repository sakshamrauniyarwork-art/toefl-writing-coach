import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reports which AI features are configured, without exposing any secret values. */
export function GET() {
  const key = Boolean(process.env.LLM_API_KEY);
  const promptAi = key && Boolean(process.env.QUESTION_MODEL);
  const gradingAi = key && Boolean(process.env.GRADING_MODEL);
  return NextResponse.json({
    prompt_ai: promptAi,
    grading_ai: gradingAi,
    // The engine /api/grade will use for this server configuration.
    grading_engine: gradingAi ? "ai" : "builtin",
  });
}

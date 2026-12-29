import { blankResponseFeedback } from "./blank-feedback";
import { MAX_RESPONSE_WORDS } from "./constants";
import type { Prompt } from "./types";
import type { GradeResponse } from "./types";

export interface GradeWritingOptions {
  /** Attempts after the first before giving up (default: 1 retry). */
  retries?: number;
}

/**
 * Grades one writing response for the exam flow.
 *
 * - A blank response is scored locally as 0 ("No credit"): the grading API
 *   requires at least one character and a blank answer should never consume a
 *   rate-limit slot or depend on the network.
 * - Otherwise POST /api/grade (AI grader when configured on the server, built-in
 *   practice rater otherwise). One retry handles a transient failure.
 */
export async function gradeWritingResponse(
  prompt: Prompt,
  response: string,
  timeUsedSeconds: number,
  timeLimitSeconds: number,
  options: GradeWritingOptions = {},
): Promise<GradeResponse> {
  const trimmed = response.trim();
  if (!trimmed) {
    return { feedback: blankResponseFeedback(prompt), source: "builtin" };
  }
  if (trimmed.split(/\s+/).length > MAX_RESPONSE_WORDS) {
    throw new Error(
      `Responses over ${MAX_RESPONSE_WORDS} words cannot be graded. Contact support or shorten the response.`,
    );
  }

  const retries = Math.max(0, options.retries ?? 1);
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          response: trimmed,
          time_used_seconds: Math.max(0, Math.round(timeUsedSeconds)),
          time_limit_seconds: Math.max(1, Math.round(timeLimitSeconds)),
        }),
      });
      let json: Partial<GradeResponse> & { error?: string; details?: string[] } = {};
      try {
        json = (await res.json()) as typeof json;
      } catch {
        // Non-JSON failure page; handled below.
      }
      if (res.ok && json.feedback) {
        return {
          feedback: json.feedback,
          source: json.source,
          notice: json.notice,
          cached: json.cached,
        };
      }
      const message =
        json.error ??
        (res.status === 429
          ? "The grader is busy right now. Wait a moment and try submitting again."
          : "The grader is temporarily unavailable.");
      // 4xx errors (except 429) will not improve on retry.
      if (res.status >= 400 && res.status < 500 && res.status !== 429) {
        throw Object.assign(new Error(message), { retryable: false });
      }
      lastError = new Error(message);
    } catch (error) {
      if (error && typeof error === "object" && (error as { retryable?: boolean }).retryable === false) {
        throw error;
      }
      // A thrown fetch error (offline, blocked, CORS) is a raw browser message;
      // replace it with something a student can act on.
      lastError =
        error instanceof Error && !(error instanceof TypeError)
          ? error
          : new Error("The grader is temporarily unavailable.");
    }
    if (attempt < retries) {
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
  }

  if (lastError instanceof Error && lastError.message) {
    throw new Error(
      `${lastError.message} Your writing is still saved. Submit the Writing section again to retry.`,
    );
  }
  throw new Error("The grader is temporarily unavailable. Submit the Writing section again to retry.");
}

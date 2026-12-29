import { LLM_TIMEOUT_MS } from "./constants";

export class LlmError extends Error {
  constructor(message: string, public readonly status?: number, public readonly code: LlmErrorCode = "provider_error") {
    super(message);
    this.name = "LlmError";
  }
}

export type LlmErrorCode = "config_missing" | "auth_rejected" | "rate_limited" | "timeout" | "provider_error";

/** Thrown when a required server environment variable is missing. */
export class LlmConfigError extends LlmError {
  constructor(message: string, public readonly missing: string[]) {
    super(message, undefined, "config_missing");
    this.name = "LlmConfigError";
  }
}

export function missingLlmEnv(role: "question" | "grading"): string[] {
  const missing: string[] = [];
  if (!process.env.LLM_API_KEY) missing.push("LLM_API_KEY");
  if (role === "question" && !process.env.QUESTION_MODEL) missing.push("QUESTION_MODEL");
  if (role === "grading" && !process.env.GRADING_MODEL) missing.push("GRADING_MODEL");
  return missing;
}

export function getLlmConfig(role: "question" | "grading") {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = role === "question" ? process.env.QUESTION_MODEL : process.env.GRADING_MODEL;
  const missing = missingLlmEnv(role);
  if (missing.length > 0) {
    throw new LlmConfigError(
      `Server is missing ${missing.join(", ")}. Add ${missing.length === 1 ? "it" : "them"} to .env.local and restart the dev server.`,
      missing,
    );
  }
  return { apiKey: apiKey!, baseUrl, model: model! };
}

/** Maps an internal LLM failure to a safe, actionable HTTP response body. */
export function publicLlmError(
  error: unknown,
  fallback: string,
): { status: number; error: string; code?: LlmErrorCode } {
  if (error instanceof LlmConfigError) {
    return { status: 503, error: error.message, code: error.code };
  }
  if (error instanceof LlmError) {
    if (error.code === "auth_rejected") {
      return {
        status: 502,
        error: "The server's LLM_API_KEY was rejected by the provider. Check LLM_API_KEY and LLM_BASE_URL in .env.local.",
        code: error.code,
      };
    }
    if (error.code === "rate_limited") {
      return {
        status: 429,
        error: "The LLM provider is rate-limiting requests right now. Wait a few seconds and try again.",
        code: error.code,
      };
    }
    if (error.code === "timeout") {
      return { status: 504, error: "The LLM provider timed out. Please try again.", code: error.code };
    }
    return { status: 502, error: fallback, code: error.code };
  }
  return { status: 502, error: fallback };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Calls an OpenAI-compatible chat completions endpoint with a 30s timeout and
 * one retry on transport/HTTP failure. Never logs request or response content
 * (student writing must not appear in server logs).
 */
export async function callLlm(
  role: "question" | "grading",
  messages: ChatMessage[],
  options: { jsonMode?: boolean; temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const { apiKey, baseUrl, model } = getLlmConfig(role);
  const body = {
    model,
    messages,
    temperature: options.temperature ?? 0.7,
    max_tokens: options.maxTokens ?? 1800,
    ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
  };

  let lastError: LlmError = new LlmError("LLM request failed.");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
        cache: "no-store",
      });
      if (!response.ok) {
        const code: LlmErrorCode =
          response.status === 401 || response.status === 403
            ? "auth_rejected"
            : response.status === 429
              ? "rate_limited"
              : "provider_error";
        lastError = new LlmError(`LLM provider returned ${response.status}.`, response.status, code);
        // Do not retry client auth/validation errors.
        if (response.status >= 400 && response.status < 500) throw lastError;
        continue;
      }
      const data = (await response.json()) as {
        choices?: { message?: { content?: string | null } }[];
      };
      const content = data.choices?.[0]?.message?.content;
      if (!content) {
        lastError = new LlmError("LLM returned an empty response.");
        continue;
      }
      return stripFences(content);
    } catch (error) {
      if (error instanceof LlmError) {
        lastError = error;
        if (error.status && error.status >= 400 && error.status < 500) throw error;
      } else {
        lastError = new LlmError("LLM request timed out or failed to connect.", undefined, "timeout");
      }
    }
  }
  throw lastError;
}

export function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/i.exec(trimmed);
  return (fenced ? fenced[1]! : trimmed).trim();
}

/** Parse and validate JSON, throwing a concise error suitable for retry feedback. */
export function parseJsonSafe(text: string): unknown {
  try {
    return JSON.parse(stripFences(text));
  } catch {
    throw new LlmError("Response was not valid JSON.");
  }
}

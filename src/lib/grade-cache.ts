import { createHash } from "node:crypto";
import { GRADE_CACHE_TTL_MS } from "./constants";
import type { Feedback, Prompt } from "./types";

interface CacheEntry {
  feedback: Feedback;
  expiresAt: number;
}

/**
 * 24-hour in-memory cache keyed on a SHA-256 hash of task + prompt + response.
 * Identical submissions avoid repeat grading costs. For multi-instance deploys,
 * replace this Map with Vercel KV / Redis `SET key value EX 86400 NX`.
 */
const cache = new Map<string, CacheEntry>();
const MAX_ENTRIES = 500;

export type GradingEngine = "ai" | "builtin";

export function gradeCacheKey(
  prompt: Prompt,
  response: string,
  engine: GradingEngine = "builtin",
): string {
  return createHash("sha256")
    .update(JSON.stringify({ task_type: prompt.type, prompt, response, engine }))
    .digest("hex");
}

export function getCachedGrade(key: string, now = Date.now()): Feedback | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return null;
  }
  return entry.feedback;
}

export function setCachedGrade(key: string, feedback: Feedback, now = Date.now()): void {
  if (cache.size >= MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { feedback, expiresAt: now + GRADE_CACHE_TTL_MS });
}

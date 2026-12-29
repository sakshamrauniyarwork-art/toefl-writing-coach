import { GRADE_RATE_LIMIT } from "./constants";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Simple fixed-window in-memory limiter: at most 10 grading requests per
 * minute per client IP. State is per Node process and resets on restart.
 *
 * To make this durable / multi-instance in production, swap `checkRateLimit`
 * for an Upstash Redis / Vercel KV sliding-window counter keyed by the same
 * `ip` (e.g., `@upstash/ratelimit` with `limit = 10, window = "1 m"`).
 */
const buckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000;

export function checkRateLimit(
  ip: string,
  limit = GRADE_RATE_LIMIT,
  now = Date.now(),
): RateLimitResult {
  const bucket = buckets.get(ip);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 60 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }
  bucket.count += 1;
  return {
    allowed: true,
    remaining: limit - bucket.count,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() ?? "local";
}

/** Periodic cleanup so the map does not grow unbounded. */
export function pruneRateLimit(now = Date.now()): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Helpers for the `improvement_feedback` field on every writing report and
 * speaking item.
 *
 * Each bullet is written as a concrete next action that names the score the
 * student can reach: "To raise your score from 3 to 4, ...". A score of 5 has
 * nothing higher to reach, so its bullets say "To keep your score at 5, ...".
 */

const PREFIX_RE =
  /^to\s+(?:raise|move|improve|push|take|bring|get)\s+(?:your\s+score\s+)?(?:from\s+\d+(?:\.\d+)?\s+)?to\s+\d+(?:\.\d+)?\s*[,:–-]?\s*|^to\s+keep\s+(?:your\s+score\s+at|a|your)\s+\d+(?:\.\d+)?\s*[,:–-]?\s*/i;

/** Canonical lead-in for the next half/full band from `score`. */
export function improvementPrefix(score: number): string {
  const safe = Number.isFinite(score) ? Math.max(0, Math.min(5, score)) : 0;
  if (safe >= 5) return "To keep your score at 5, ";
  return `To raise your score from ${safe} to ${safe + 1}, `;
}

/** Removes any existing "To raise your score from X to Y," lead-in. */
export function stripImprovementPrefix(text: string): string {
  return text.trim().replace(PREFIX_RE, "").trim();
}

/**
 * Normalizes improvement bullets so every one names the same target score.
 * Used after hard caps change a score, so the advice never points at a stale
 * score.
 */
export function withImprovementPrefix(score: number, texts: string[]): string[] {
  const prefix = improvementPrefix(score);
  return texts
    .map((text) => stripImprovementPrefix(text))
    .filter((text) => text.length > 0)
    .map((text) => `${prefix}${text}`);
}

import {
  MAX_FINGERPRINTS,
  MAX_RECENT_PROMPTS,
  OVERLAP_THRESHOLD,
} from "./constants";
import { extractKeywords, keywordOverlap, STOPWORDS, tokenize } from "./words";
import type { Prompt, PromptFingerprint, PromptSummary } from "./types";

/** Generic prompt/instruction words that should not count as topic overlap. */
const DEDUPE_STOPWORDS = new Set([
  "explain", "describe", "ask", "request", "suggest", "propose", "apologize",
  "recommend", "invite", "decline", "thank", "offer", "meeting", "specific",
  "before", "need", "needs", "require", "requires", "step", "completed",
  "why", "about", "would", "could", "should", "whether", "please", "also",
  "one", "two", "three", "time", "date", "day", "days", "week", "schedule",
  "email", "message", "write", "writing", "situation", "instruction",
  "instructions", "information", "problem", "course", "professor", "student",
  "posts", "post", "position", "reason", "opinion", "example", "detail",
  "details", "because", "however", "therefore", "although", "since", "until",
  "available", "help", "tell", "know", "send", "give", "make", "work",
  "people", "thing", "things", "something", "another", "different", "following",
  "attention", "finished", "finish", "task", "room", "office", "department",
  "club", "project", "support", "confirm", "updates", "update", "complete",
  "soon", "week", "month", "next", "several", "number", "place", "group",
  "members", "students", "staff", "professor", "office", "requested", "needed",
]);

/** Topic-bearing keywords used for fingerprinting and repetition checks. */
function dedupeKeywords(text: string, limit = 20): string[] {
  const counts = new Map<string, number>();
  for (const token of tokenize(text)) {
    if (STOPWORDS.has(token) || DEDUPE_STOPWORDS.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

function promptText(prompt: Prompt): string {
  return prompt.type === "email"
    ? `${prompt.recipient} ${prompt.situation} ${prompt.instructions.join(" ")}`
    : `${prompt.course} ${prompt.professor_post} ${prompt.student_posts.map((p) => p.post).join(" ")}`;
}

/** Stable-ish fingerprint: task type + category + main topic keywords. */
export function fingerprintPrompt(prompt: Prompt): string {
  const base =
    prompt.type === "email"
      ? `email|${prompt.category}|${prompt.recipient}`
      : `discussion|${prompt.course}`;
  return `${base}|${dedupeKeywords(promptText(prompt), 10).join(",")}`;
}

export function summarizePrompt(prompt: Prompt): PromptSummary {
  return {
    type: prompt.type,
    category: prompt.type === "email" ? prompt.category : undefined,
    recipient: prompt.type === "email" ? prompt.recipient : undefined,
    topic: prompt.type === "discussion" ? prompt.course : undefined,
    keywords: dedupeKeywords(promptText(prompt), 20),
  };
}

export function appendFingerprint(
  list: PromptFingerprint[],
  prompt: Prompt,
  now = Date.now(),
): PromptFingerprint[] {
  return [...list, { fingerprint: fingerprintPrompt(prompt), created_at: new Date(now).toISOString() }]
    .slice(-MAX_FINGERPRINTS);
}

export function appendRecentPrompt(
  list: PromptSummary[],
  prompt: Prompt,
): PromptSummary[] {
  return [...list, summarizePrompt(prompt)].slice(-MAX_RECENT_PROMPTS);
}

/**
 * Returns true if the candidate shares > 40% of its topic keywords with any of
 * the recent summaries of the same task type (or with an exact fingerprint).
 */
export function hasSignificantOverlap(
  candidate: Prompt,
  recent: PromptSummary[],
  fingerprints: PromptFingerprint[] = [],
  threshold = OVERLAP_THRESHOLD,
): boolean {
  if (fingerprints.some((f) => f.fingerprint === fingerprintPrompt(candidate))) return true;
  const candidateKeywords = dedupeKeywords(promptText(candidate), 20);
  const sameType = recent.filter((s) => s.type === candidate.type);
  return sameType.some((summary) => {
    const sharedCategory =
      candidate.type === "email" &&
      summary.category &&
      summary.category === candidate.category;
    const overlap = keywordOverlap(candidateKeywords, summary.keywords);
    return overlap > threshold || (sharedCategory && overlap > threshold * 0.75);
  });
}

/** Deterministic random pick from a readonly list using a seed. */
export function seededPick<T>(items: readonly T[], seed: number): T {
  const index = Math.abs(seed) % items.length;
  return items[index]!;
}

export { extractKeywords };

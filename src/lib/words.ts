export const STOPWORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
  "as", "at", "be", "because", "been", "before", "being", "below", "between", "both", "but",
  "by", "can", "could", "did", "do", "does", "doing", "down", "during", "each", "few", "for",
  "from", "further", "had", "has", "have", "having", "he", "her", "here", "hers", "herself",
  "him", "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself", "just",
  "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of", "off", "on", "once",
  "only", "or", "other", "our", "ours", "ourselves", "out", "over", "own", "same", "she",
  "should", "so", "some", "such", "than", "that", "the", "their", "theirs", "them",
  "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too",
  "under", "until", "up", "very", "was", "we", "were", "what", "when", "where", "which",
  "while", "who", "whom", "why", "will", "with", "would", "you", "your", "yours", "yourself",
  "yourselves", "also", "however", "therefore", "would", "could", "please", "dear", "sincerely",
  "regards", "best", "thank", "thanks", "hello", "hi", "one", "two", "get", "got", "make",
]);

/** Whitespace split, ignoring empty tokens. */
export function countWords(text: string): number {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9']+/g) ?? []).filter((t) => t.length > 2);
}

export function extractKeywords(text: string, limit = 12): string[] {
  const counts = new Map<string, number>();
  for (const token of tokenize(text)) {
    if (STOPWORDS.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([word]) => word);
}

/** Jaccard-like overlap of keyword sets. Returns 0..1. */
export function keywordOverlap(a: string[], b: string[]): number {
  const setA = new Set(a.map((s) => s.toLowerCase()));
  const setB = new Set(b.map((s) => s.toLowerCase()));
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const item of setA) if (setB.has(item)) shared++;
  return shared / Math.min(setA.size, setB.size);
}

/** Fraction of response words (whitespace tokens, lowercased, punctuation trimmed)
 * that appear anywhere in the prompt text. Measures topical vocabulary overlap. */
export function promptWordOverlap(promptText: string, responseText: string): number {
  const responseWords = responseText.trim().split(/\s+/).filter(Boolean)
    .map((w) => w.toLowerCase().replace(/[^a-z0-9']/g, ""));
  if (responseWords.length === 0) return 0;
  const promptWords = new Set(
    promptText.toLowerCase().match(/[a-z0-9']+/g) ?? [],
  );
  let shared = 0;
  for (const word of responseWords) {
    if (word.length > 2 && promptWords.has(word)) shared++;
  }
  return shared / responseWords.length;
}

/**
 * Fraction of response tokens covered by a contiguous n-word sequence copied
 * verbatim from the prompt text. Reusing the topic nouns a task requires is
 * normal; lifting whole phrases from the prompt is not. Used for the >25%
 * copying cap, so it counts only shared runs of at least `n` words (default 5).
 */
export function copiedPromptShare(promptText: string, responseText: string, n = 5): number {
  const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const promptTokens = words(promptText);
  const responseTokens = words(responseText);
  if (responseTokens.length < n || promptTokens.length < n) return 0;
  const grams = new Set<string>();
  for (let i = 0; i + n <= promptTokens.length; i++) {
    grams.add(promptTokens.slice(i, i + n).join(" "));
  }
  const covered = new Array<boolean>(responseTokens.length).fill(false);
  for (let i = 0; i + n <= responseTokens.length; i++) {
    if (grams.has(responseTokens.slice(i, i + n).join(" "))) {
      for (let j = i; j < i + n; j++) covered[j] = true;
    }
  }
  return covered.filter(Boolean).length / responseTokens.length;
}

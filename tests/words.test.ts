import { describe, expect, it } from "vitest";
import { countWords, extractKeywords, keywordOverlap, promptWordOverlap } from "@/lib/words";

describe("word count", () => {
  it("splits on whitespace and ignores empty tokens", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   \n\t  ")).toBe(0);
    expect(countWords("Hello   world\n\tfrom TOEFL")).toBe(4);
  });

  it("treats contractions as single whitespace tokens", () => {
    expect(countWords("I can't believe it's already done")).toBe(6);
  });
});

describe("keyword overlap", () => {
  it("detects high overlap and ignores stopwords", () => {
    const a = extractKeywords("The library will close on Friday for renovations and moving books.");
    const b = extractKeywords("Library renovations on Friday mean moving books to another floor.");
    expect(keywordOverlap(a, b)).toBeGreaterThan(0.4);
  });

  it("returns 0 when sets are disjoint", () => {
    expect(keywordOverlap(["apple", "orchard"], ["rocket", "telescope"])).toBe(0);
  });

  it("measures prompt-word copying fraction", () => {
    const prompt = "Explain why the campus library should extend its evening hours during finals week.";
    const copied = "the campus library should extend its evening hours during finals week";
    expect(promptWordOverlap(prompt, copied)).toBeGreaterThan(0.25);
    const original = "Students need quiet spaces after dinner because many work jobs in the daytime.";
    expect(promptWordOverlap(prompt, original)).toBeLessThan(0.25);
  });
});

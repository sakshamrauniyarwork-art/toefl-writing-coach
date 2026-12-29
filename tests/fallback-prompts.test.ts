import { describe, expect, it } from "vitest";
import {
  DISCUSSION_PROMPT_BANK,
  EMAIL_PROMPT_BANK,
  pickBuiltinPrompt,
} from "@/lib/fallback-prompts";
import { discussionPromptSchema, emailPromptSchema } from "@/lib/schemas";
import { fingerprintPrompt, summarizePrompt } from "@/lib/dedupe";
import { EMAIL_CATEGORIES } from "@/lib/types";

describe("built-in fallback prompt bank", () => {
  it("contains only schema-valid email prompts covering every category once", () => {
    expect(EMAIL_PROMPT_BANK.length).toBe(EMAIL_CATEGORIES.length);
    for (const prompt of EMAIL_PROMPT_BANK) {
      const parsed = emailPromptSchema.safeParse(prompt);
      expect(parsed.success, `${prompt.category}: ${parsed.success ? "" : parsed.error.message}`).toBe(true);
    }
    expect(new Set(EMAIL_PROMPT_BANK.map((p) => p.category)).size).toBe(EMAIL_CATEGORIES.length);
    expect(new Set(EMAIL_PROMPT_BANK.map((p) => p.recipient)).size).toBe(EMAIL_PROMPT_BANK.length);
  });

  it("contains only schema-valid discussion prompts", () => {
    expect(DISCUSSION_PROMPT_BANK.length).toBeGreaterThanOrEqual(10);
    for (const { prompt } of DISCUSSION_PROMPT_BANK) {
      const parsed = discussionPromptSchema.safeParse(prompt);
      expect(parsed.success, `${prompt.course}: ${parsed.success ? "" : parsed.error.message}`).toBe(true);
    }
    expect(new Set(DISCUSSION_PROMPT_BANK.map((entry) => entry.topic)).size).toBe(
      DISCUSSION_PROMPT_BANK.length,
    );
  });

  it("has unique fingerprints across the entire bank", () => {
    const all = [
      ...EMAIL_PROMPT_BANK.map(fingerprintPrompt),
      ...DISCUSSION_PROMPT_BANK.map((entry) => fingerprintPrompt(entry.prompt)),
    ];
    expect(new Set(all).size).toBe(all.length);
  });

  it("prefers an unused prompt matching the requested category", () => {
    const wanted = EMAIL_PROMPT_BANK.find((p) => p.category === "apologize for a mistake")!;
    const recent = EMAIL_PROMPT_BANK.filter((p) => p !== wanted).map(summarizePrompt);
    const picked = pickBuiltinPrompt(
      { task_type: "email", category: wanted.category, difficulty: wanted.difficulty, seed: 1 },
      recent,
    );
    expect(picked).not.toBeNull();
    expect(picked!.type).toBe("email");
    expect(fingerprintPrompt(picked!)).toBe(fingerprintPrompt(wanted));
  });

  it("avoids recently used prompts and is deterministic for a seed", () => {
    const used = [EMAIL_PROMPT_BANK[0]!, EMAIL_PROMPT_BANK[1]!];
    const recent = used.map(summarizePrompt);
    const first = pickBuiltinPrompt(
      { task_type: "email", category: used[0]!.category, difficulty: "standard", seed: 7 },
      recent,
    );
    const second = pickBuiltinPrompt(
      { task_type: "email", category: used[0]!.category, difficulty: "standard", seed: 7 },
      recent,
    );
    expect(first).not.toBeNull();
    expect(fingerprintPrompt(first!)).toBe(fingerprintPrompt(second!));
    expect(recent.map((r) => r.keywords.join(","))).not.toContain(
      summarizePrompt(first!).keywords.join(","),
    );
  });

  it("returns a discussion prompt when discussion is requested", () => {
    const picked = pickBuiltinPrompt(
      { task_type: "discussion", topic: "transport", seed: 3 },
      [],
    );
    expect(picked?.type).toBe("discussion");
  });
});

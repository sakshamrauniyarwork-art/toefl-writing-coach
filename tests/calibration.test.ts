import { describe, expect, it } from "vitest";
import { gradeWithLlm } from "@/lib/grading";
import { gradeWithBuiltin } from "@/lib/builtin-grader";
import { gradeRequestSchema } from "@/lib/schemas";
import { countWords } from "@/lib/words";
import { CALIBRATION_SET } from "./fixtures/calibration-set";

describe("calibration test set", () => {
  it("contains 8 original responses balanced across scores and tasks", () => {
    expect(CALIBRATION_SET).toHaveLength(8);
    const counts = new Map<number, number>();
    for (const c of CALIBRATION_SET) {
      counts.set(c.expected, (counts.get(c.expected) ?? 0) + 1);
      expect(countWords(c.response)).toBeGreaterThan(20);
    }
    expect(counts.get(2)).toBe(2);
    expect(counts.get(3)).toBe(2);
    expect(counts.get(4)).toBe(2);
    expect(counts.get(5)).toBe(2);
    expect(CALIBRATION_SET.filter((c) => c.prompt.type === "email")).toHaveLength(4);
    expect(CALIBRATION_SET.filter((c) => c.prompt.type === "discussion")).toHaveLength(4);
  });

  it("built-in practice rater scores every calibration case within ±1", () => {
    const results: string[] = [];
    for (const c of CALIBRATION_SET) {
      const request = gradeRequestSchema.parse({
        prompt: c.prompt,
        response: c.response,
        time_used_seconds: 240,
        time_limit_seconds: c.prompt.time_limit_seconds,
      });
      const feedback = gradeWithBuiltin(request);
      results.push(`${c.id}: expected ${c.expected}, got ${feedback.score}`);
      expect(Math.abs(feedback.score - c.expected), results.join(" | ")).toBeLessThanOrEqual(1);
    }
  });

  const live = Boolean(process.env.LLM_API_KEY && process.env.GRADING_MODEL);

  it.skipIf(!live)("grader scores every calibration case within ±1 (live GRADING_MODEL)", async () => {
    const results: string[] = [];
    for (const c of CALIBRATION_SET) {
      const request = gradeRequestSchema.parse({
        prompt: c.prompt,
        response: c.response,
        time_used_seconds: 240,
        time_limit_seconds: c.prompt.time_limit_seconds,
      });
      const feedback = await gradeWithLlm(request);
      results.push(`${c.id}: expected ${c.expected}, got ${feedback.score}`);
      expect(Math.abs(feedback.score - c.expected), results.join(" | ")).toBeLessThanOrEqual(1);
    }
  }, 120_000);
});

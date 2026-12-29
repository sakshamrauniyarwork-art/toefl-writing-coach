import { afterEach, describe, expect, it, vi } from "vitest";
import { gradeWritingResponse } from "@/lib/grade-client";
import { gradeWithBuiltin } from "@/lib/builtin-grader";
import { MAX_RESPONSE_WORDS } from "@/lib/constants";
import { buildExamForm } from "@/lib/exam-form";
import type { Feedback } from "@/lib/types";

const form = buildExamForm(2026);
const prompt = form.writing.email;
const response =
  "Dear Professor Alvarez, I am writing to request a short extension on the research summary because I was ill this week. Could I submit it on Monday instead? I have completed the reading and will finish the analysis over the weekend. Thank you for your understanding. Sincerely, Maya Chen";
const builtinFeedback: Feedback = gradeWithBuiltin({
  prompt,
  response,
  time_used_seconds: 120,
  time_limit_seconds: 420,
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("gradeWritingResponse", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("scores a blank response locally with no network call", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    for (const blank of ["", "   \n\t "]) {
      const result = await gradeWritingResponse(prompt, blank, 30, 420);
      expect(result.feedback.score).toBe(0);
      expect(result.feedback.score_label).toBe("No credit");
      expect(result.feedback.improvement_feedback.length).toBeGreaterThanOrEqual(2);
      expect(result.feedback.grader).toBe("builtin");
      expect(result.source).toBe("builtin");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects responses over the word limit before calling the API", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const tooLong = Array.from({ length: MAX_RESPONSE_WORDS + 1 }, () => "word").join(" ");
    await expect(gradeWritingResponse(prompt, tooLong, 30, 420)).rejects.toThrow(
      new RegExp(`over ${MAX_RESPONSE_WORDS} words`),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the trimmed response with rounded timings and returns the graded feedback", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ feedback: builtinFeedback, source: "ai", cached: true }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await gradeWritingResponse(prompt, `  ${response}  `, 120.6, 420.4);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/grade");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(String(init.body))).toEqual({
      prompt,
      response,
      time_used_seconds: 121,
      time_limit_seconds: 420,
    });
    expect(result.source).toBe("ai");
    expect(result.cached).toBe(true);
    expect(result.feedback).toEqual(builtinFeedback);
  });

  it("retries once after a transient server failure and succeeds", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: "Grader temporarily unavailable" }, 503))
      .mockResolvedValueOnce(jsonResponse({ feedback: builtinFeedback, source: "builtin" }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await gradeWritingResponse(prompt, response, 100, 420);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.feedback).toEqual(builtinFeedback);
    expect(result.source).toBe("builtin");
  });

  it("retries a 429 rate limit and reports a clear message if it persists", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ error: "Too many grading requests. Wait a minute and try again." }, 429),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(gradeWritingResponse(prompt, response, 100, 420)).rejects.toThrow(
      /Too many grading requests.*Submit the Writing section again to retry\./s,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not retry 4xx validation errors and surfaces the server message", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ error: "Write a response before submitting." }, 400));
    vi.stubGlobal("fetch", fetchMock);

    await expect(gradeWritingResponse(prompt, response, 100, 420)).rejects.toThrow(
      "Write a response before submitting.",
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses a generic message when the server error body is not JSON", async () => {
    const fetchMock = vi.fn(async () => new Response("Bad Gateway", { status: 502 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(gradeWritingResponse(prompt, response, 100, 420)).rejects.toThrow(
      /grader is temporarily unavailable.*submit the Writing section again to retry/i,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("honours the retries option and handles network errors", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(gradeWritingResponse(prompt, response, 100, 420, { retries: 0 })).rejects.toThrow(
      /temporarily unavailable.*Submit the Writing section again to retry\./i,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockClear();
    await expect(gradeWritingResponse(prompt, response, 100, 420)).rejects.toThrow(
      /Submit the Writing section again to retry\./,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

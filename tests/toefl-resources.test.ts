import { describe, expect, it } from "vitest";
import { SCORING_GUIDE } from "@/lib/constants";
import { buildPromptMessages } from "@/lib/prompts";
import { generatePromptRequestSchema } from "@/lib/schemas";
import {
  formatOfficialDiscussionRubric,
  OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC,
  TOEFL_EXAM_SOURCES,
  TOEFL_SOURCES,
  TOEFL_SOURCE_URLS,
  TOEFL_TASK_FRAMES,
} from "@/lib/toefl-resources";

describe("official TOEFL resources", () => {
  it("cites official ets.org sources with access dates", () => {
    expect(TOEFL_SOURCES.length).toBeGreaterThanOrEqual(6);
    for (const source of TOEFL_SOURCES) {
      expect(source.url).toMatch(/^https:\/\/www\.ets\.org\//);
      expect(source.publisher).toBe("ETS");
      expect(["2026-12-25", "2026-12-26"]).toContain(source.accessed);
      expect(source.used_for.length).toBeGreaterThan(20);
    }
    const byId = new Map(TOEFL_SOURCES.map((source) => [source.id, source]));
    expect(byId.get("writing-section")!.accessed).toBe("2026-12-25");
    expect(byId.get("writing-rubrics")!.accessed).toBe("2026-12-25");
    expect(byId.get("writing-rubrics-enhanced")!.accessed).toBe("2026-12-25");
    expect(byId.get("writing-practice-sets")!.accessed).toBe("2026-12-25");
    expect(byId.get("exam-content")!.accessed).toBe("2026-12-26");
    expect(byId.get("exam-specs-2026")!.accessed).toBe("2026-12-26");
    expect(byId.get("exam-content")!.used_for).toContain("Reading 50 items");
    expect(byId.get("exam-content")!.used_for).toContain("Speaking 11 items");
    expect(byId.get("exam-specs-2026")!.used_for).toContain("1–6 section score scale");
    expect(byId.get("exam-specs-2026")!.used_for).toContain("practice estimates");
    expect(TOEFL_SOURCE_URLS.writing_section).toBe(
      "https://www.ets.org/toefl/test-takers/ibt/about/content/writing.html",
    );
    expect(TOEFL_SOURCE_URLS.writing_rubrics).toBe(
      "https://www.ets.org/pdfs/toefl/toefl-ibt-writing-rubrics.pdf",
    );
    expect(TOEFL_SOURCE_URLS.writing_practice_sets).toBe(
      "https://www.ets.org/pdfs/toefl/toefl-ibt-writing-practice-sets.pdf",
    );
    expect(TOEFL_SOURCE_URLS.exam_content).toBe(
      "https://www.ets.org/toefl/test-takers/ibt/about/content.html",
    );
    expect(TOEFL_SOURCE_URLS.exam_specs_2026).toBe(
      "https://www.ets.org/content/dam/ets-org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf",
    );
    expect(TOEFL_EXAM_SOURCES.map((source) => source.id)).toEqual(["exam-content", "exam-specs-2026"]);
    for (const source of TOEFL_EXAM_SOURCES) {
      expect(source.accessed).toBe("2026-12-26");
      expect(source.used_for).toMatch(/no ETS questions|not ETS conversions/i);
    }
  });

  it("embeds the official Academic Discussion rubric descriptors verbatim", () => {
    expect(Object.keys(OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC).map(Number).sort()).toEqual([
      0, 1, 2, 3, 4, 5,
    ]);
    expect(OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC[5].description).toContain(
      "consistent facility in the use of language",
    );
    expect(OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC[5].bullets[0]).toBe(
      "Relevant and well-elaborated explanations, exemplifications, and/or details",
    );
    expect(OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC[3].label).toBe("A partially successful response");
    expect(OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC[0].description).toContain("arbitrary keystrokes");
    expect(OFFICIAL_ACADEMIC_DISCUSSION_RUBRIC[0].description).toContain("entirely copied from the prompt");

    const text = formatOfficialDiscussionRubric();
    expect(text).toContain("5 — A fully successful response");
    expect(text).toContain("Minimal original language; any coherent language is mostly borrowed from the stimulus");
    expect(text).toContain("0 — No credit");
  });

  it("injects official sources and the verbatim rubric into SCORING_GUIDE", () => {
    expect(SCORING_GUIDE).toContain(TOEFL_SOURCE_URLS.writing_section);
    expect(SCORING_GUIDE).toContain(TOEFL_SOURCE_URLS.writing_rubrics);
    expect(SCORING_GUIDE).toContain("OFFICIAL ETS RUBRIC (verbatim descriptors)");
    expect(SCORING_GUIDE).toContain("Relevant and adequately elaborated explanations");
    expect(SCORING_GUIDE).toContain("WRITE AN EMAIL — PRACTICE DESCRIPTORS");
    expect(SCORING_GUIDE).toContain("if any instruction is missing, score <= 3");
    expect(SCORING_GUIDE).toContain("Discussion under 100 words: score <= 3");
  });

  it("uses official-style task directions for both writing tasks", () => {
    expect(TOEFL_TASK_FRAMES.email.lead("Professor Lindqvist")).toBe(
      "Write an email to Professor Lindqvist. In your email, do the following:",
    );
    expect(TOEFL_TASK_FRAMES.email.time_seconds).toBe(420);
    expect(TOEFL_TASK_FRAMES.discussion.lead("Introduction to Public Health")).toBe(
      "Your professor is teaching a class on Introduction to Public Health. Write a post responding to the professor's question.",
    );
    expect(TOEFL_TASK_FRAMES.discussion.bullets).toEqual([
      "express and support your opinion",
      "make a contribution to the discussion",
    ]);
    expect(TOEFL_TASK_FRAMES.discussion.time_note).toContain("at least 100 words");
    expect(TOEFL_TASK_FRAMES.discussion.time_note).toContain("10 minutes");
    expect(TOEFL_TASK_FRAMES.discussion.time_seconds).toBe(600);
    expect(TOEFL_TASK_FRAMES.discussion.min_words).toBe(100);
  });

  it("grounds both generator prompts in the official TOEFL format", () => {
    const email = buildPromptMessages(
      generatePromptRequestSchema.parse({
        task_type: "email",
        category: "request an extension",
        difficulty: "standard",
        seed: 1,
      }),
    );
    expect(email.system).toContain("OFFICIAL TOEFL task format");
    expect(email.system).toContain("no specialized background knowledge");
    expect(email.system).toContain("Write an Email is set in an academic or social situation");

    const discussion = buildPromptMessages(
      generatePromptRequestSchema.parse({
        task_type: "discussion",
        topic: "education",
        difficulty: "hard",
        seed: 2,
      }),
    );
    expect(discussion.system).toContain("make a contribution to the discussion");
    expect(discussion.system).toContain("at least 100 words");
    expect(discussion.system).toContain("10 minutes");
    expect(discussion.system).toContain("express and support your opinion");
    expect(discussion.user).toContain("no specialized background knowledge");
    expect(discussion.user).toContain("expressing and supporting their own opinion");
  });
});

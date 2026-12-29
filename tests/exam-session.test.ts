import { afterEach, describe, expect, it, vi } from "vitest";
import { WRITING_PART_SECONDS } from "@/lib/exam-blueprint";
import { scoreReading } from "@/lib/exam-scoring";
import { buildExamForm } from "@/lib/exam-form";
import {
  ACTIVE_EXAM_KEY,
  advanceWritingPart,
  clearActiveExamSession,
  loadActiveExamSession,
  newActiveExamSession,
  normalizeActiveExamSession,
  saveActiveExamSession,
  writingPartBudgetOverrun,
  writingPartElapsed,
  writingTaskTimesUsed,
  type WritingState,
} from "@/lib/exam-session";

function baseWriting(overrides: Partial<WritingState> = {}): WritingState {
  return {
    part: "build",
    part_started_at: 10_000,
    part_elapsed_seconds: { build: 0, email: 0, discussion: 0 },
    email_response: "",
    discussion_response: "",
    ...overrides,
  };
}

describe("newActiveExamSession", () => {
  it("starts a full exam on Reading with empty answers", () => {
    const session = newActiveExamSession({ seed: 1234.9, mode: "full", sectionOnly: "writing", untimed: false });
    expect(session.version).toBe(1);
    expect(session.seed).toBe(1234);
    expect(session.mode).toBe("full");
    expect(session.section_only).toBeUndefined();
    expect(session.untimed).toBe(false);
    expect(session.current_section).toBe("reading");
    expect(session.section_started_at).toBeNull();
    expect(session.completed).toEqual([]);
    expect(session.reading_answers).toEqual({});
    expect(session.listening_answers).toEqual({});
    expect(session.listening_played).toEqual({});
    expect(session.build_answers).toEqual({});
    expect(session.writing).toEqual({
      part: "build",
      part_started_at: null,
      part_elapsed_seconds: { build: 0, email: 0, discussion: 0 },
      email_response: "",
      discussion_response: "",
    });
    expect(session.speaking_answers).toEqual({});
  });

  it("starts section practice on the chosen section and normalizes the seed", () => {
    const session = newActiveExamSession({ seed: -55, mode: "section", sectionOnly: "speaking", untimed: true });
    expect(session.seed).toBe(55);
    expect(session.mode).toBe("section");
    expect(session.section_only).toBe("speaking");
    expect(session.current_section).toBe("speaking");
    expect(session.untimed).toBe(true);

    const noSection = newActiveExamSession({ seed: 1, mode: "section", untimed: false });
    expect(noSection.section_only).toBe("reading");
    expect(noSection.current_section).toBe("reading");
  });
});

describe("normalizeActiveExamSession", () => {
  it("round-trips a fully populated session", () => {
    const session = newActiveExamSession({ seed: 2026, mode: "full", untimed: false });
    session.current_section = "writing";
    session.section_started_at = 1_700_000_000_000;
    session.completed = [scoreReading(buildExamForm(2026), {}, 120)];
    session.reading_answers = { "cw:cw-library-hours:b1": "ension", "dl-anything": "2" };
    session.listening_answers = { "cr-01": 2 };
    session.listening_played = { "cr-01": true };
    session.build_answers = { "bs-present-perfect-continuous": ["The research team", "has been studying"] };
    session.writing = {
      part: "email",
      part_started_at: 1_700_000_100_000,
      part_elapsed_seconds: { build: 360, email: 0, discussion: 0 },
      email_response: "Dear Professor,",
      discussion_response: "",
    };
    session.speaking_answers = { "repeat:lr-library-friday": { transcript: "The library will close early on Friday.", duration_seconds: 4 } };

    const parsed = JSON.parse(JSON.stringify(session));
    const normalized = normalizeActiveExamSession(parsed);
    expect(normalized).toEqual(session);
  });

  it("rejects values that are not version-1 sessions", () => {
    expect(normalizeActiveExamSession(null)).toBeNull();
    expect(normalizeActiveExamSession("nope")).toBeNull();
    expect(normalizeActiveExamSession([])).toBeNull();
    expect(normalizeActiveExamSession({})).toBeNull();
    expect(normalizeActiveExamSession({ version: 2, seed: 1 })).toBeNull();
    expect(normalizeActiveExamSession({ version: 1, seed: "1" })).toBeNull();
    expect(normalizeActiveExamSession({ version: 1, seed: Number.NaN })).toBeNull();
  });

  it("repairs malformed fields defensively", () => {
    const normalized = normalizeActiveExamSession({
      version: 1,
      seed: -42.8,
      mode: "weird",
      section_only: "not-a-section",
      untimed: "yes",
      current_section: "nope",
      section_started_at: "yesterday",
      completed: [
        { section: "reading", raw: 1 },
        { section: "bogus" },
        null,
        "x",
      ],
      reading_answers: { ok: "abc", bad: 5, alsoBad: null },
      listening_answers: { ok: 2, negative: -1, float: 1.5, str: "1" },
      listening_played: { ok: true, no: false, nope: 1 },
      build_answers: { good: ["a", "b"], mixed: ["a", 2], no: "a" },
      writing: {
        part: "essay",
        part_started_at: "now",
        part_elapsed_seconds: { build: 120, email: -5, discussion: "x" },
        email_response: "Hi",
        discussion_response: 42,
      },
      speaking_answers: {
        good: { transcript: "hello", duration_seconds: 3 },
        partial: { transcript: 5, duration_seconds: "x" },
        bad: "text",
      },
    });
    expect(normalized).not.toBeNull();
    expect(normalized!.seed).toBe(42);
    expect(normalized!.mode).toBe("full");
    expect(normalized!.section_only).toBeUndefined();
    expect(normalized!.untimed).toBe(false);
    expect(normalized!.current_section).toBe("reading");
    expect(normalized!.section_started_at).toBeNull();
    expect(normalized!.completed).toHaveLength(1);
    expect(normalized!.completed[0]!.section).toBe("reading");
    expect(normalized!.reading_answers).toEqual({ ok: "abc" });
    expect(normalized!.listening_answers).toEqual({ ok: 2 });
    expect(normalized!.listening_played).toEqual({ ok: true });
    expect(normalized!.build_answers).toEqual({ good: ["a", "b"] });
    expect(normalized!.writing).toEqual({
      part: "build",
      part_started_at: null,
      part_elapsed_seconds: { build: 120, email: 0, discussion: 0 },
      email_response: "Hi",
      discussion_response: "",
    });
    expect(normalized!.speaking_answers).toEqual({
      good: { transcript: "hello", duration_seconds: 3 },
      partial: { transcript: "", duration_seconds: 0 },
    });
  });

  it("keeps a section-practice session on its section when current_section is invalid", () => {
    const normalized = normalizeActiveExamSession({
      version: 1,
      seed: 9,
      mode: "section",
      section_only: "listening",
      current_section: "bogus",
    });
    expect(normalized!.mode).toBe("section");
    expect(normalized!.section_only).toBe("listening");
    expect(normalized!.current_section).toBe("listening");
  });
});

describe("active exam persistence (localStorage)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubLocalStorage(initial: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(initial));
    const localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    };
    vi.stubGlobal("window", { localStorage });
    return store;
  }

  it("returns null when there is no window, no stored session, or corrupt JSON", () => {
    expect(loadActiveExamSession()).toBeNull();
    expect(saveActiveExamSession.bind(null, newActiveExamSession({ seed: 1, mode: "full", untimed: false }))).not.toThrow();

    stubLocalStorage();
    expect(loadActiveExamSession()).toBeNull();

    const store = stubLocalStorage({ [ACTIVE_EXAM_KEY]: "{not json" });
    expect(loadActiveExamSession()).toBeNull();
    expect(store.has(ACTIVE_EXAM_KEY)).toBe(true);

    stubLocalStorage({ [ACTIVE_EXAM_KEY]: JSON.stringify({ version: 99 }) });
    expect(loadActiveExamSession()).toBeNull();
  });

  it("saves, loads, and clears the active session under its own key", () => {
    const store = stubLocalStorage();
    const session = newActiveExamSession({ seed: 7, mode: "section", sectionOnly: "writing", untimed: false });
    session.section_started_at = 500;
    session.writing.email_response = "hello";
    saveActiveExamSession(session);
    expect(store.has(ACTIVE_EXAM_KEY)).toBe(true);
    expect(ACTIVE_EXAM_KEY).toBe("toefl-coach:exam-active:v1");
    expect(loadActiveExamSession()).toEqual(session);
    clearActiveExamSession();
    expect(store.has(ACTIVE_EXAM_KEY)).toBe(false);
    expect(loadActiveExamSession()).toBeNull();
  });
});

describe("writing part timing helpers", () => {
  it("reports stored time for other parts and live time for the current part", () => {
    const writing = baseWriting({ part: "build", part_started_at: 10_000 });
    expect(writingPartElapsed(writing, "build", 15_500)).toBe(5);
    expect(writingPartElapsed(writing, "build", 9_000)).toBe(0);
    expect(writingPartElapsed(writing, "email", 15_500)).toBe(0);

    const stored = baseWriting({
      part: "email",
      part_started_at: 20_000,
      part_elapsed_seconds: { build: 345, email: 5, discussion: 0 },
    });
    expect(writingPartElapsed(stored, "build", 21_000)).toBe(345);
    expect(writingPartElapsed(stored, "email", 21_000)).toBe(6);
    expect(writingPartElapsed(baseWriting({ part_started_at: null, part_elapsed_seconds: { build: 12, email: 0, discussion: 0 } }), "build", 99_000)).toBe(12);
  });

  it("banks the current part's seconds when advancing forward only", () => {
    const build = baseWriting({ part: "build", part_started_at: 10_000 });
    const email = advanceWritingPart(build, "email", 20_000);
    expect(email.part).toBe("email");
    expect(email.part_started_at).toBe(20_000);
    expect(email.part_elapsed_seconds).toEqual({ build: 10, email: 0, discussion: 0 });

    const discussion = advanceWritingPart(email, "discussion", 30_000);
    expect(discussion.part).toBe("discussion");
    expect(discussion.part_elapsed_seconds).toEqual({ build: 10, email: 10, discussion: 0 });

    // Skipping straight from build to discussion still banks build only.
    const skipped = advanceWritingPart(build, "discussion", 25_000);
    expect(skipped.part_elapsed_seconds).toEqual({ build: 15, email: 0, discussion: 0 });

    // No going backwards or staying put.
    expect(advanceWritingPart(email, "build", 40_000)).toBe(email);
    expect(advanceWritingPart(email, "email", 40_000)).toBe(email);
    expect(advanceWritingPart(discussion, "email", 40_000)).toBe(discussion);
  });

  it("reports email and discussion time only once those parts were reached", () => {
    const build = baseWriting({ part: "build", part_started_at: 10_000 });
    expect(writingTaskTimesUsed(build, 30_000)).toEqual({ email: 0, discussion: 0 });
    const email = advanceWritingPart(build, "email", 30_000);
    expect(writingTaskTimesUsed(email, 30_000 + 120_000)).toEqual({ email: 120, discussion: 0 });
    const discussion = advanceWritingPart(email, "discussion", 30_000 + 120_000);
    expect(writingTaskTimesUsed(discussion, 30_000 + 120_000 + 60_000)).toEqual({ email: 120, discussion: 60 });
  });

  it("detects when a task's suggested budget runs out in timed mode", () => {
    const build = baseWriting({ part: "build", part_started_at: 0 });
    expect(
      writingPartBudgetOverrun(build, (WRITING_PART_SECONDS.build - 1) * 1000, WRITING_PART_SECONDS),
    ).toBeNull();
    expect(
      writingPartBudgetOverrun(build, WRITING_PART_SECONDS.build * 1000, WRITING_PART_SECONDS),
    ).toBe("email");

    const email = baseWriting({ part: "email", part_started_at: 0 });
    expect(
      writingPartBudgetOverrun(email, (WRITING_PART_SECONDS.email - 1) * 1000, WRITING_PART_SECONDS),
    ).toBeNull();
    expect(
      writingPartBudgetOverrun(email, WRITING_PART_SECONDS.email * 1000, WRITING_PART_SECONDS),
    ).toBe("discussion");

    const discussion = baseWriting({ part: "discussion", part_started_at: 0 });
    expect(writingPartBudgetOverrun(discussion, 10_000, WRITING_PART_SECONDS)).toBeNull();
    expect(WRITING_PART_SECONDS).toEqual({ build: 360, email: 420, discussion: 600 });
  });
});

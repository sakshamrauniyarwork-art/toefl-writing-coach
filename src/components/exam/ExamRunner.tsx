"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import {
  EXAM_SECTION_ORDER,
  SECTION_ITEM_COUNTS,
  SECTION_SECONDS,
  SECTION_SPECS,
  formatBand,
} from "@/lib/exam-blueprint";
import { buildExamForm, type ExamForm } from "@/lib/exam-form";
import { finalizeExamResult } from "@/lib/exam-scoring";
import {
  clearActiveExamSession,
  loadActiveExamSession,
  saveActiveExamSession,
} from "@/lib/exam-session";
import type {
  ActiveExamSession,
  ExamSectionId,
  SectionResult,
} from "@/lib/exam-types";
import { formatClock } from "@/lib/timer";
import { Alert } from "@/components/ui";
import { TimerDisplay } from "@/components/Timer";
import { useNow } from "./shared";
import { ReadingSection } from "./ReadingSection";
import { ListeningSection } from "./ListeningSection";
import { WritingSection } from "./WritingSection";
import { SpeakingSection } from "./SpeakingSection";

type LoadPhase = "loading" | "missing" | "ready";

const SECTION_BADGES: Record<ExamSectionId, string> = {
  reading: "R",
  listening: "L",
  writing: "W",
  speaking: "S",
};

export function ExamRunner() {
  const router = useRouter();
  const { addAttempt, addExamResult } = useCoach();
  const [phase, setPhase] = useState<LoadPhase>("loading");
  const [session, setSession] = useState<ActiveExamSession | null>(null);
  const now = useNow(1000);
  const finishedRef = useRef(false);

  /* Resume an in-progress exam after refresh, or show the empty state. */
  useEffect(() => {
    const stored = loadActiveExamSession();
    if (!stored) {
      setPhase("missing");
      return;
    }
    setSession(stored);
    setPhase("ready");
  }, []);

  const seed = session?.seed;
  const form: ExamForm | null = useMemo(
    () => (seed === undefined ? null : buildExamForm(seed)),
    [seed],
  );

  /* Persist every change so a refresh resumes the exact same attempt. */
  useEffect(() => {
    if (phase !== "ready" || !session || finishedRef.current) return;
    saveActiveExamSession(session);
  }, [phase, session]);

  const update = useCallback((updater: (prev: ActiveExamSession) => ActiveExamSession) => {
    setSession((prev) => (prev ? updater(prev) : prev));
  }, []);

  const section = session?.current_section;
  const startedAt = session?.section_started_at ?? null;

  /* Bring the new section's directions (or first item) into view. */
  useEffect(() => {
    if (phase !== "ready" || typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [phase, section]);

  const handleSectionSubmit = useCallback(
    (result: SectionResult) => {
      if (!session || finishedRef.current) return;
      const completed = [...session.completed, result];
      const order: ExamSectionId[] =
        session.mode === "section" && session.section_only
          ? [session.section_only]
          : [...EXAM_SECTION_ORDER];
      const nextSection = order[order.indexOf(result.section) + 1];

      if (nextSection) {
        setSession({
          ...session,
          completed,
          current_section: nextSection,
          section_started_at: null,
        });
        return;
      }

      finishedRef.current = true;
      const createdAt = new Date().toISOString();
      const id = crypto.randomUUID();
      const elapsed = completed.reduce((sum, s) => sum + s.time_used_seconds, 0);
      const finalResult = finalizeExamResult({
        id,
        created_at: createdAt,
        seed: session.seed,
        mode: session.mode,
        section_only: session.mode === "section" ? session.section_only : undefined,
        sections: completed,
        elapsed_seconds: elapsed,
      });
      addExamResult(finalResult);

      /* Graded writing tasks also join the regular writing history. */
      const writing = completed.find((s) => s.section === "writing")?.writing;
      for (const record of [writing?.email, writing?.discussion]) {
        if (!record || record.response.trim() === "") continue;
        addAttempt({
          id: crypto.randomUUID(),
          created_at: createdAt,
          task_type: record.task_type,
          prompt: record.prompt,
          response: record.response,
          feedback: record.feedback,
          time_used_seconds: record.time_used_seconds,
          time_limit_seconds: record.time_limit_seconds,
          submitted_over_time: record.time_used_seconds > record.time_limit_seconds,
        });
      }

      clearActiveExamSession();
      router.replace(`/exam/result/${id}`);
    },
    [session, addAttempt, addExamResult, router],
  );

  if (phase === "loading") {
    return (
      <p className="muted" role="status">
        Loading your exam…
      </p>
    );
  }

  if (phase === "missing" || !session || !form || !section) {
    return (
      <div className="space-y-4">
        <div className="card space-y-3 text-center">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">No active exam</h1>
          <p className="muted mx-auto max-w-lg text-sm">
            There is no exam in progress in this browser. Start a full exam or a single-section
            practice from the exam overview.
          </p>
          <Link href="/exam" className="btn-primary inline-flex">
            Go to exam overview
          </Link>
        </div>
      </div>
    );
  }

  const spec = SECTION_SPECS[section];
  const order: ExamSectionId[] =
    session.mode === "section" && session.section_only
      ? [session.section_only]
      : [...EXAM_SECTION_ORDER];
  const limit = SECTION_SECONDS[section];
  const completedIds = new Set(session.completed.map((s) => s.section));
  const elapsedRaw = startedAt == null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
  const elapsed = startedAt == null ? 0 : session.untimed ? elapsedRaw : Math.min(elapsedRaw, limit);
  const remaining = Math.max(0, limit - elapsedRaw);
  const timed = !session.untimed;
  const expired = timed && startedAt != null && elapsedRaw >= limit;
  const autoSubmit = expired && section !== "speaking";
  const lastCompleted = session.completed[session.completed.length - 1];
  const finishedFull = session.mode === "section" && session.completed.length > 0;

  function beginSection() {
    const at = Date.now();
    update((prev) => ({
      ...prev,
      section_started_at: at,
      writing:
        prev.current_section === "writing"
          ? { ...prev.writing, part_started_at: prev.writing.part_started_at ?? at }
          : prev.writing,
    }));
  }

  return (
    <div className="space-y-5">
      {/* Exam header: section, timer, save & exit */}
      <header className="card space-y-4" aria-label="Exam status and timer">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="muted text-xs font-semibold uppercase tracking-wide">
              2026 TOEFL iBT practice exam ·{" "}
              {session.mode === "full"
                ? "Full exam"
                : `Section practice: ${spec.label}`}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {spec.label}
            </h1>
            <p className="muted mt-1 text-sm">
              {SECTION_ITEM_COUNTS[section]} questions · {formatClock(limit)} suggested ·{" "}
              {session.untimed ? "untimed practice" : "timed like the real section"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {timed ? (
              <TimerDisplay
                remainingSeconds={remaining}
                expired={expired}
                enabled={startedAt != null}
                limitSeconds={limit}
              />
            ) : (
              <span
                className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white"
                aria-label={`${formatClock(elapsed)} elapsed, untimed practice`}
              >
                {formatClock(elapsed)}{" "}
                <span className="font-sans text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  elapsed · untimed
                </span>
              </span>
            )}
            <Link href="/exam" className="btn-secondary">
              Save &amp; exit
            </Link>
          </div>
        </div>

        {/* Full-exam section tracker */}
        {session.mode === "full" && (
          <ol className="flex flex-wrap items-center gap-2" aria-label="Exam sections">
            {order.map((id, index) => {
              const active = id === section;
              const done = completedIds.has(id);
              const result = session.completed.find((s) => s.section === id);
              return (
                <li
                  key={id}
                  aria-current={active ? "step" : undefined}
                  className={`flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-500"
                      : done
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
                        : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/10 text-[11px] font-bold dark:bg-white/10">
                    {done ? "✓" : index + 1}
                  </span>
                  <span>{SECTION_SPECS[id].label}</span>
                  {result && (
                    <span className="opacity-80">
                      {result.raw}/{result.max_raw} · {formatBand(result.band)}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {session.mode === "full" && (
          <p className="muted text-xs">
            Sections run in the official order — Reading → Listening → Writing → Speaking. Each
            section submits separately, cannot be revisited, and has its own timer.
          </p>
        )}

        {expired && (
          <Alert kind="warn">
            {section === "speaking"
              ? "The 8-minute section budget is up. Speaking does not auto-submit: finish your current answer and submit when ready."
              : `Section time is up (${formatClock(limit)}). ${
                  session.untimed ? "" : "Your answers are being submitted automatically."
                }`}
          </Alert>
        )}
      </header>

      {startedAt == null ? (
        <DirectionsPanel
          key={section}
          section={section}
          mode={session.mode}
          untimed={session.untimed}
          previous={lastCompleted}
          allDone={finishedFull}
          onBegin={beginSection}
        />
      ) : (
        <>
          {section === "reading" && (
            <ReadingSection
              form={form}
              session={session}
              update={update}
              now={now}
              startedAt={startedAt}
              elapsedSeconds={elapsed}
              expired={expired}
              autoSubmit={autoSubmit}
              onSubmit={handleSectionSubmit}
            />
          )}
          {section === "listening" && (
            <ListeningSection
              form={form}
              session={session}
              update={update}
              now={now}
              startedAt={startedAt}
              elapsedSeconds={elapsed}
              expired={expired}
              autoSubmit={autoSubmit}
              onSubmit={handleSectionSubmit}
            />
          )}
          {section === "writing" && (
            <WritingSection
              form={form}
              session={session}
              update={update}
              now={now}
              startedAt={startedAt}
              elapsedSeconds={elapsed}
              expired={expired}
              autoSubmit={autoSubmit}
              onSubmit={handleSectionSubmit}
            />
          )}
          {section === "speaking" && (
            <SpeakingSection
              form={form}
              session={session}
              update={update}
              now={now}
              startedAt={startedAt}
              elapsedSeconds={elapsed}
              expired={expired}
              autoSubmit={autoSubmit}
              onSubmit={handleSectionSubmit}
            />
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Directions shown before each section begins                          */
/* ------------------------------------------------------------------ */

function DirectionsPanel({
  section,
  mode,
  untimed,
  previous,
  allDone,
  onBegin,
}: {
  section: ExamSectionId;
  mode: ActiveExamSession["mode"];
  untimed: boolean;
  previous: SectionResult | undefined;
  allDone: boolean;
  onBegin: () => void;
}) {
  const spec = SECTION_SPECS[section];
  return (
    <div className="space-y-5">
      {previous && (
        <Alert kind="info">
          <strong>{previous.label}</strong> submitted: {previous.raw} of {previous.max_raw} points
          (practice band {formatBand(previous.band)}). {allDone ? "" : "The next section starts when you press Begin."}
        </Alert>
      )}

      <section className="card space-y-5" aria-label={`${spec.label} directions`}>
        <div>
          <p className="muted text-xs font-bold uppercase tracking-wide">
            {mode === "full" ? "Section directions" : "Practice directions"}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {spec.label}
          </h2>
          <p className="muted mt-1 text-base">{spec.claim}</p>
        </div>

        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <dt className="muted text-xs font-semibold uppercase tracking-wide">Questions</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {SECTION_ITEM_COUNTS[section]}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <dt className="muted text-xs font-semibold uppercase tracking-wide">Time</dt>
            <dd className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {formatClock(spec.seconds)}
              {untimed && (
                <span className="ml-2 align-middle text-xs font-semibold text-amber-700 dark:text-amber-300">
                  timer off
                </span>
              )}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <dt className="muted text-xs font-semibold uppercase tracking-wide">Scoring</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
              {section === "reading" || section === "listening"
                ? "1 point per correct answer; practice band 1–6"
                : section === "writing"
                  ? "Build a Sentence 1 pt each; Email & Discussion 0–5 each"
                  : "Each spoken answer 0–5 from its transcript; band 1–6"}
            </dd>
          </div>
        </dl>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            Directions
          </h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
            {spec.directions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
            What is in this section
          </h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {spec.modules.map((m) => (
              <li
                key={m.task_type}
                className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
              >
                <p className="font-semibold text-slate-900 dark:text-white">
                  {m.label}{" "}
                  <span className="chip ml-1 bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {m.practice_items} in this practice form
                  </span>
                </p>
                <p className="muted mt-1 text-sm">{m.description}</p>
              </li>
            ))}
          </ul>
        </div>

        {section === "speaking" && (
          <Alert kind="info">
            Microphone access is optional. Your browser&apos;s speech recognition fills the
            transcript; if it is unavailable (or the microphone is blocked), type what you said.
            Audio never leaves your device and is never stored. The practice rater scores the
            transcript and timing only — pronunciation is not assessed.
          </Alert>
        )}
        {section === "listening" && (
          <Alert kind="info">
            {mode === "full"
              ? "Full-exam mode: each audio stimulus plays once with synthesized speech. Questions and choices stay hidden until it finishes, and the transcript is not shown while you answer. If speech synthesis is unavailable in this browser, the transcript is shown after you try to play and the item counts as played."
              : "Section practice: you may replay each audio and read the transcript while answering."}
          </Alert>
        )}
        {section === "writing" && (
          <Alert kind="info">
            {untimed
              ? "Untimed practice: no task budgets or auto-submission. The exam still moves Build a Sentence → Write an Email → Write for an Academic Discussion in order, and each part is final once you continue."
              : "The 23:00 section timer is the shared Writing budget. Suggested task budgets are 6:00 for Build a Sentence, 7:00 for Write an Email, and 10:00 for the Academic Discussion. When a task's budget runs out, the exam moves forward automatically; you cannot go back. If the 23:00 timer runs out, the section is submitted and graded right away."}
          </Alert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <p className="muted text-sm">
            The {timedLabel(untimed)} timer starts only when you press Begin. You cannot pause a
            timed section once it has started; closing the tab keeps your place and the clock keeps
            running.
          </p>
          <button type="button" className="btn-primary" onClick={onBegin}>
            {untimed ? `Begin ${spec.label} (untimed)` : `Begin ${spec.label} section`}
          </button>
        </div>
      </section>
    </div>
  );
}

function timedLabel(untimed: boolean): string {
  return untimed ? "elapsed" : "section";
}

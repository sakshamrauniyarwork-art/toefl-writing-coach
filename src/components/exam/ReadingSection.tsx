"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ctwKey, type ExamForm } from "@/lib/exam-form";
import { SECTION_SECONDS } from "@/lib/exam-blueprint";
import { scoreReading } from "@/lib/exam-scoring";
import type { CompleteWordsBlank, CompleteWordsPassage } from "@/lib/reading-bank";
import { Alert } from "@/components/ui";
import { QuestionOptions, StepPalette } from "./shared";
import type { ExamSectionProps } from "./types";

type ReadingStep =
  | { kind: "cw"; passage: CompleteWordsPassage }
  | { kind: "daily_life"; set: ExamForm["reading"]["daily_life"][number] }
  | { kind: "academic"; passage: ExamForm["reading"]["academic"][number] };

function readingSteps(form: ExamForm): ReadingStep[] {
  return [
    ...form.reading.complete_words.map((passage): ReadingStep => ({ kind: "cw", passage })),
    ...form.reading.daily_life.map((set): ReadingStep => ({ kind: "daily_life", set })),
    ...form.reading.academic.map((passage): ReadingStep => ({ kind: "academic", passage })),
  ];
}

function blankSuffixLength(blank: CompleteWordsBlank): number {
  const prefix = blank.prefix.toLowerCase();
  const answer = blank.answer.toLowerCase();
  const missing = answer.startsWith(prefix) ? answer.length - prefix.length : answer.length;
  return Math.max(1, missing);
}

function stepComplete(step: ReadingStep, answers: Record<string, string>): boolean {
  if (step.kind === "cw") {
    return step.passage.blanks.every((blank) => (answers[ctwKey(step.passage.id, blank.id)] ?? "").trim() !== "");
  }
  const questions = step.kind === "daily_life" ? step.set.questions : step.passage.questions;
  return questions.every((q) => (answers[q.id] ?? "") !== "");
}

function stepItemCount(step: ReadingStep): number {
  if (step.kind === "cw") return step.passage.blanks.length;
  return step.kind === "daily_life" ? step.set.questions.length : step.passage.questions.length;
}

function blankRange(start: number, count: number): string {
  return count === 1 ? `${start}` : `${start}–${start + count - 1}`;
}

export function ReadingSection({
  form,
  session,
  update,
  elapsedSeconds,
  autoSubmit,
  onSubmit,
}: ExamSectionProps) {
  const steps = useMemo(() => readingSteps(form), [form]);
  const answers = session.reading_answers;

  const cwCount = form.reading.complete_words.length;
  const dlCount = form.reading.daily_life.length;
  const acCount = form.reading.academic.length;

  const [step, setStep] = useState(() => {
    const firstIncomplete = steps.findIndex((s) => !stepComplete(s, answers));
    return firstIncomplete === -1 ? 0 : firstIncomplete;
  });
  const [confirming, setConfirming] = useState(false);
  const submittedRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  const totalItems = useMemo(() => steps.reduce((sum, s) => sum + stepItemCount(s), 0), [steps]);
  const answeredItems = useMemo(() => {
    let count = 0;
    for (const s of steps) {
      if (s.kind === "cw") {
        count += s.passage.blanks.filter((b) => (answers[ctwKey(s.passage.id, b.id)] ?? "").trim() !== "").length;
      } else {
        const qs = s.kind === "daily_life" ? s.set.questions : s.passage.questions;
        count += qs.filter((q) => (answers[q.id] ?? "") !== "").length;
      }
    }
    return count;
  }, [steps, answers]);
  const unanswered = totalItems - answeredItems;
  const allStepsDone = steps.every((s) => stepComplete(s, answers));

  const elapsed = session.untimed
    ? Math.max(0, elapsedSeconds)
    : Math.min(Math.max(0, elapsedSeconds), SECTION_SECONDS.reading);

  const current = steps[step] ?? steps[0]!;

  useEffect(() => {
    if (!autoSubmit || submittedRef.current) return;
    submittedRef.current = true;
    onSubmit(scoreReading(form, answers, elapsed));
    // Fires once when the timer reaches zero; answers/form are current at that render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSubmit]);

  function setAnswer(key: string, value: string) {
    update((prev) => ({
      ...prev,
      reading_answers: { ...prev.reading_answers, [key]: value },
    }));
  }

  function goTo(nextIndex: number) {
    const clamped = Math.max(0, Math.min(steps.length - 1, nextIndex));
    setStep(clamped);
    topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  function requestSubmit() {
    if (submittedRef.current) return;
    if (unanswered > 0 && !confirming) {
      setConfirming(true);
      topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
      return;
    }
    submittedRef.current = true;
    onSubmit(scoreReading(form, answers, elapsed));
  }

  function renderPassageText(passage: CompleteWordsPassage) {
    const blanksById = new Map(passage.blanks.map((b, index) => [b.id, { blank: b, index }]));
    const parts = passage.text.split(/(\{\{b\d+\}\})/g);
    return (
      <div className="text-base leading-loose text-slate-900 dark:text-slate-100">
        {parts.map((part, i) => {
          const match = /^\{\{(b\d+)\}\}$/.exec(part);
          if (!match) return <span key={i}>{part}</span>;
          const entry = blanksById.get(match[1]!);
          if (!entry) return <span key={i}>{part}</span>;
          const { blank, index } = entry;
          const key = ctwKey(passage.id, blank.id);
          const value = answers[key] ?? "";
          const missing = blankSuffixLength(blank);
          return (
            <span key={i} className="whitespace-nowrap">
              <span className="font-medium">{blank.prefix}</span>
              <input
                id={`cw-${passage.id}-${blank.id}`}
                type="text"
                value={value}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^a-zA-Z]/g, "").slice(0, blank.answer.length);
                  setAnswer(key, cleaned);
                }}
                maxLength={blank.answer.length}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label={`Blank ${index + 1} of ${passage.blanks.length}: word beginning with ${blank.prefix}. Type the missing ${missing} letter${missing === 1 ? "" : "s"} or the whole word.`}
                className={`mx-0.5 inline-block rounded-lg border-2 px-1.5 py-0.5 text-center align-baseline text-base font-semibold outline-none transition ${
                  value.trim()
                    ? "border-emerald-500 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100"
                    : "border-blue-500 bg-blue-50 text-blue-950 focus:border-blue-700 dark:border-blue-400 dark:bg-blue-950/50 dark:text-blue-100"
                }`}
                style={{ width: `${Math.max(2.5, missing + 1.5)}ch` }}
              />
            </span>
          );
        })}
      </div>
    );
  }

  function renderQuestionList(
    questions: ExamForm["reading"]["daily_life"][number]["questions"],
  ) {
    return (
      <ol className="space-y-5">
        {questions.map((q, i) => {
          const raw = answers[q.id];
          const value = raw !== undefined && raw !== "" && Number.isInteger(Number(raw)) ? Number(raw) : undefined;
          return (
            <li key={q.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <p className="mb-3 flex gap-2 font-medium leading-relaxed text-slate-900 dark:text-white">
                <span className="font-bold text-blue-700 dark:text-blue-300">{i + 1}.</span>
                <span>{q.prompt}</span>
              </p>
              <QuestionOptions
                questionId={`reading-${q.id}`}
                options={q.options}
                value={value}
                onChange={(index) => setAnswer(q.id, String(index))}
              />
            </li>
          );
        })}
      </ol>
    );
  }

  const cwDone = form.reading.complete_words.map((p) => stepComplete({ kind: "cw", passage: p }, answers));
  const dlDone = form.reading.daily_life.map((s) => stepComplete({ kind: "daily_life", set: s }, answers));
  const acDone = form.reading.academic.map((p) => stepComplete({ kind: "academic", passage: p }, answers));

  const stepLabel =
    current.kind === "cw"
      ? "Complete the Words"
      : current.kind === "daily_life"
        ? "Read in Daily Life"
        : "Read an Academic Passage";

  return (
    <div className="space-y-5" ref={topRef}>
      <section className="card space-y-4" aria-label="Reading navigation">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Step {step + 1} of {steps.length}: {stepLabel}
            </h2>
            <p className="muted text-sm">
              {answeredItems} of {totalItems} questions answered
              {unanswered > 0 ? ` · ${unanswered} unanswered` : " · all answered"}
            </p>
          </div>
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {SESSION_LABEL}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Complete the Words ({blankRange(1, cwCount)})
            </p>
            <StepPalette
              ariaLabel="Complete the Words passages"
              items={form.reading.complete_words.map((p, i) => ({
                key: p.id,
                label: String(i + 1),
                done: cwDone[i] ?? false,
                current: step === i,
                title: `${p.title} (${p.blanks.length} blanks)`,
              }))}
              current={step}
              onSelect={(i) => goTo(i)}
            />
          </div>
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Read in Daily Life ({blankRange(cwCount + 1, dlCount)})
            </p>
            <StepPalette
              ariaLabel="Daily life reading sets"
              items={form.reading.daily_life.map((s, i) => ({
                key: s.id,
                label: String(cwCount + i + 1),
                done: dlDone[i] ?? false,
                current: step === cwCount + i,
                title: `${s.title} (${s.questions.length} questions)`,
              }))}
              current={step - cwCount}
              onSelect={(i) => goTo(cwCount + i)}
            />
          </div>
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Read an Academic Passage ({blankRange(cwCount + dlCount + 1, acCount)})
            </p>
            <StepPalette
              ariaLabel="Academic passages"
              items={form.reading.academic.map((p, i) => ({
                key: p.id,
                label: String(cwCount + dlCount + i + 1),
                done: acDone[i] ?? false,
                current: step === cwCount + dlCount + i,
                title: `${p.title} (${p.questions.length} questions)`,
              }))}
              current={step - cwCount - dlCount}
              onSelect={(i) => goTo(cwCount + dlCount + i)}
            />
          </div>
          <p className="muted text-xs">
            <span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-300 align-middle dark:bg-emerald-700" />
            green numbers are fully answered. You may move between passages and return to any
            question in this section before submitting.
          </p>
        </div>
      </section>

      <section className="card space-y-5" aria-label={`Item ${step + 1}: ${stepLabel}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200">
            {stepLabel}
          </span>
          {current.kind === "cw" && (
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {current.passage.blanks.length} blanks
            </span>
          )}
          {current.kind === "daily_life" && (
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {current.set.format}
            </span>
          )}
          {current.kind === "academic" && (
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {current.passage.discipline}
            </span>
          )}
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {current.kind === "cw" ? current.passage.difficulty : current.kind === "daily_life" ? current.set.difficulty : current.passage.difficulty}
          </span>
        </div>

        {current.kind === "cw" && (
          <>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{current.passage.title}</h3>
            <Alert kind="info">
              Type only the missing letters after the printed part of each word (for example,{" "}
              <code className="font-semibold">ext</code> + <code className="font-semibold">ension</code>), or
              type the whole word. Spelling counts; each blank is worth 1 point.
            </Alert>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40 sm:p-5">
              {renderPassageText(current.passage)}
            </div>
            <div>
              <p className="muted mb-2 text-xs font-bold uppercase tracking-wide">Blank status</p>
              <div className="flex flex-wrap gap-1.5">
                {current.passage.blanks.map((blank, index) => {
                  const done = (answers[ctwKey(current.passage.id, blank.id)] ?? "").trim() !== "";
                  return (
                    <button
                      key={blank.id}
                      type="button"
                      onClick={() => document.getElementById(`cw-${current.passage.id}-${blank.id}`)?.focus()}
                      className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition ${
                        done
                          ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
                          : "border-slate-300 bg-white text-slate-700 hover:border-blue-400 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                      }`}
                      aria-label={`Go to blank ${index + 1}${done ? " (answered)" : " (empty)"}`}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {current.kind === "daily_life" && (
          <>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{current.set.title}</h3>
            <Alert kind="info">Read the text, then answer each question. Select the best choice.</Alert>
            <div className="whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-base leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-100 sm:p-5">
              {current.set.text}
            </div>
            <div>{renderQuestionList(current.set.questions)}</div>
          </>
        )}

        {current.kind === "academic" && (
          <>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{current.passage.title}</h3>
            <Alert kind="info">
              Read the academic passage, then answer the questions. Select the best choice for each
              question.
            </Alert>
            <div className="whitespace-pre-line rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-base leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-100 sm:p-5">
              {current.passage.text}
            </div>
            <div>{renderQuestionList(current.passage.questions)}</div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <button
            type="button"
            className="btn-secondary"
            disabled={step === 0}
            onClick={() => goTo(step - 1)}
          >
            ← Previous
          </button>
          <span className="muted text-xs">
            Passage {step + 1} / {steps.length}
          </span>
          {step < steps.length - 1 ? (
            <button type="button" className="btn-primary" onClick={() => goTo(step + 1)}>
              Next →
            </button>
          ) : (
            <a href="#reading-submit" className="btn-primary">
              Go to submit ↓
            </a>
          )}
        </div>
      </section>

      <section id="reading-submit" className="card space-y-4" aria-label="Submit Reading section">
        {confirming && unanswered > 0 && (
          <Alert kind="warn">
            You still have <strong>{unanswered}</strong> unanswered question{unanswered === 1 ? "" : "s"}.
            Unanswered questions score 0. Submit anyway, or keep working.
          </Alert>
        )}
        {!session.untimed && elapsed >= SECTION_SECONDS.reading && (
          <Alert kind="warn">Section time is up. Your Reading section is being submitted.</Alert>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Ready to submit Reading?</h2>
            <p className="muted text-sm">
              {answeredItems} of {totalItems} answered
              {allStepsDone ? " · every question has an answer" : ` · ${unanswered} unanswered`}. You
              cannot return to Reading after submitting.
            </p>
          </div>
          {confirming && unanswered > 0 ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setConfirming(false)}
              >
                Keep working
              </button>
              <button type="button" className="btn-primary" onClick={requestSubmit}>
                Submit Reading anyway
              </button>
            </div>
          ) : (
            <button type="button" className="btn-primary" onClick={requestSubmit}>
              Submit Reading
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

const SESSION_LABEL = "50 questions · 30:00";

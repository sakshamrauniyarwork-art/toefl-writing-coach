"use client";

import { useState } from "react";
import { CriteriaBars } from "./CriteriaBars";
import { ScoreBadge } from "./ScoreBadge";
import { TaskBadge, Alert } from "./ui";
import { formatClock } from "@/lib/timer";
import { countWords } from "@/lib/words";
import type { Attempt, Feedback } from "@/lib/types";

const STATUS_STYLES: Record<string, string> = {
  full: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
  partial: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  missing: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100",
};

export function FeedbackReport({
  feedback,
  attempt,
  onPracticeNext,
  practicing,
}: {
  feedback: Feedback;
  attempt?: Attempt;
  onPracticeNext?: () => void;
  practicing?: boolean;
}) {
  const [compare, setCompare] = useState(false);
  const studentText = attempt?.response ?? "";
  const weakest = [...feedback.criteria].sort((a, b) => a.score - b.score)[0];
  const improvementFeedback = feedback.improvement_feedback ?? [];

  return (
    <div className="space-y-6">
      {/* 1. Header */}
      <section className="card flex flex-wrap items-center justify-between gap-5" aria-label="Score summary">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <TaskBadge type={feedback.task_type} />
            {feedback.grader === "builtin" && (
              <span
                className="chip bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100"
                title="Offline, rule-based practice estimate — not an official ETS score"
              >
                Built-in practice rater
              </span>
            )}
            {attempt?.submitted_over_time && (
              <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                Submitted over time
              </span>
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Your feedback report</h1>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm muted">
            <div><dt className="inline font-semibold">Words: </dt><dd className="inline">{feedback.word_count}</dd></div>
            <div><dt className="inline font-semibold">Time used: </dt><dd className="inline">{formatClock(attempt?.time_used_seconds ?? 0)}</dd></div>
            {attempt && (
              <div><dt className="inline font-semibold">Date: </dt><dd className="inline">{new Date(attempt.created_at).toLocaleDateString()}</dd></div>
            )}
          </dl>
        </div>
        <ScoreBadge score={feedback.score} />
      </section>

      {/* 2. Criteria bars */}
      <section className="card" aria-labelledby="criteria-heading">
        <h2 id="criteria-heading" className="mb-4 text-lg font-bold text-slate-900 dark:text-white">
          Criteria breakdown
        </h2>
        <CriteriaBars criteria={feedback.criteria} />
      </section>

      {/* 3. Instruction / engagement check */}
      <section className="card" aria-labelledby="check-heading">
        <h2 id="check-heading" className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
          {feedback.task_type === "email" ? "Instruction check" : "Engagement check"}
        </h2>
        {feedback.task_type === "email" ? (
          <ul className="space-y-3">
            {feedback.instruction_check.map((item, i) => (
              <li key={i} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`chip ${STATUS_STYLES[item.status]}`}>{item.status.toUpperCase()}</span>
                  <span className="font-medium text-slate-900 dark:text-white">{item.instruction}</span>
                </div>
                <p className="muted mt-1.5 text-sm">{item.comment}</p>
              </li>
            ))}
          </ul>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <span className={`chip ${feedback.criteria.find((c) => c.name === "Engagement with peers") && feedback.criteria.find((c) => c.name === "Engagement with peers")!.score >= 3 ? STATUS_STYLES.full : STATUS_STYLES.partial}`}>
                {feedback.criteria.find((c) => c.name === "Engagement with peers") && feedback.criteria.find((c) => c.name === "Engagement with peers")!.score >= 3 ? "ENGAGED" : "NEEDS WORK"}
              </span>
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Did you respond to a classmate&apos;s specific point?
              </span>
            </div>
            <p className="muted text-sm">
              {feedback.criteria.find((c) => c.name === "Engagement with peers")?.comment}
            </p>
            <p className="muted text-xs">
              Position & support: {feedback.criteria.find((c) => c.name === "Position and support")?.comment}
            </p>
          </div>
        )}
      </section>

      {/* 4. Strengths + 3 priority fixes */}
      <section className="grid gap-6 md:grid-cols-2" aria-label="Strengths and priority fixes">
        <div className="card">
          <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">What worked</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-800 dark:text-slate-100">
            {feedback.strengths.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </div>
        <div className="card border-amber-300 dark:border-amber-700">
          <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-white">3 priority fixes</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-800 dark:text-slate-100">
            {feedback.priority_fixes.map((fix, i) => <li key={i}>{fix}</li>)}
          </ol>
        </div>
      </section>

      {/* 4b. Improvement feedback tied to the next score */}
      {improvementFeedback.length > 0 && (
        <section
          className="card border-indigo-300 bg-indigo-50/50 dark:border-indigo-800 dark:bg-indigo-950/30"
          aria-labelledby="improve-heading"
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <h2 id="improve-heading" className="text-lg font-bold text-slate-900 dark:text-white">
              Improvement feedback
            </h2>
            <span className="chip bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100">
              {feedback.score >= 5 ? "Protect your 5" : `Next score: ${feedback.score + 1}/5`}
            </span>
          </div>
          <p className="muted mb-3 text-sm">
            Your current score is <strong className="text-slate-900 dark:text-white">{feedback.score}/5</strong>
            {feedback.score_limiter ? <> and the biggest limiter is <strong className="text-slate-900 dark:text-white">{feedback.score_limiter}</strong></> : null}.
            Make these specific changes to reach the next level:
          </p>
          <ol className="space-y-2.5">
            {improvementFeedback.map((item, i) => (
              <li
                key={i}
                className="flex gap-3 rounded-xl border border-indigo-200 bg-white/80 p-3 text-sm text-slate-800 dark:border-indigo-900 dark:bg-slate-900/60 dark:text-slate-100"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white"
                >
                  {i + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 5. Corrections table */}
      <section className="card" aria-labelledby="corrections-heading">
        <h2 id="corrections-heading" className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
          Corrections
        </h2>
        {feedback.corrections.length === 0 ? (
          <p className="muted text-sm">No high-impact corrections identified.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wide muted dark:border-slate-700">
                  <th className="py-2 pr-3">Original</th>
                  <th className="py-2 pr-3">Corrected</th>
                  <th className="py-2">Rule</th>
                </tr>
              </thead>
              <tbody>
                {feedback.corrections.map((c, i) => (
                  <tr key={i} className="border-b border-slate-100 align-top dark:border-slate-800">
                    <td className="py-2.5 pr-3 text-rose-800 dark:text-rose-300">“{c.original}”</td>
                    <td className="py-2.5 pr-3 font-medium text-emerald-800 dark:text-emerald-300">“{c.corrected}”</td>
                    <td className="py-2.5 muted">{c.rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 6. Vocabulary upgrades */}
      <section className="card" aria-labelledby="vocab-heading">
        <h2 id="vocab-heading" className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
          Vocabulary upgrades
        </h2>
        {feedback.vocabulary_upgrades.length === 0 ? (
          <p className="muted text-sm">No vocabulary upgrades suggested for this response.</p>
        ) : (
          <ul className="space-y-3">
            {feedback.vocabulary_upgrades.map((v, i) => (
              <li key={i} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/70">
                <p className="font-medium text-slate-900 dark:text-white">
                  <span className="text-rose-800 dark:text-rose-300">{v.original}</span>
                  {" → "}
                  <span className="text-emerald-800 dark:text-emerald-300">{v.upgrade}</span>
                </p>
                <p className="muted mt-1 italic">“{v.example}”</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 7. Model response with Compare toggle */}
      <section className="card" aria-labelledby="model-heading">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="model-heading" className="text-lg font-bold text-slate-900 dark:text-white">
              Model response
            </h2>
            <p className="muted text-xs">
              Model response: for learning the structure, not for memorizing. ({countWords(feedback.model_response)} words)
            </p>
          </div>
          {studentText && (
            <button
              type="button"
              onClick={() => setCompare(!compare)}
              aria-pressed={compare}
              className="btn-secondary !py-1.5"
            >
              {compare ? "Hide comparison" : "Compare with my response"}
            </button>
          )}
        </div>
        <div className={`grid gap-4 ${compare ? "md:grid-cols-2" : "grid-cols-1"}`}>
          {compare && (
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide muted">Your response</h3>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                {studentText}
              </p>
            </div>
          )}
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-800 dark:bg-blue-950/40">
            {compare && (
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-blue-900 dark:text-blue-200">
                Score-5 model
              </h3>
            )}
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-900 dark:text-white">
              {feedback.model_response}
            </p>
          </div>
        </div>
      </section>

      {/* 8. Next focus + practice button */}
      <section className="card flex flex-wrap items-center justify-between gap-4" aria-labelledby="next-heading">
        <div className="max-w-2xl">
          <h2 id="next-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Next focus
          </h2>
          <p className="muted mt-1 text-sm">{feedback.next_focus}</p>
          {weakest && <p className="muted mt-1 text-xs">Weakest criterion here: {weakest.name}</p>}
        </div>
        {onPracticeNext && (
          <button type="button" onClick={onPracticeNext} disabled={practicing} className="btn-primary disabled:opacity-60">
            {practicing ? "Creating prompt…" : "Practice this next"}
          </button>
        )}
      </section>

      {/* 9. Disclaimer */}
      <Alert kind="info">
        {feedback.disclaimer}
        {feedback.grader === "builtin" &&
          " This report was produced by the built-in practice rater, which checks your writing against transparent rules (task coverage, email conventions, organization, peer engagement, elaboration, grammar patterns, and vocabulary range) without sending your text to any external service."}
      </Alert>
    </div>
  );
}

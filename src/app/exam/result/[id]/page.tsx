"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import { EXAM_DISCLAIMER, FULL_EXAM_BASE_SECONDS, SECTION_SPECS, formatBand } from "@/lib/exam-blueprint";
import type {
  ExamItemRecord,
  ExamResult,
  ExamSectionId,
  SectionResult,
  SpeakingExamRecord,
  WritingExamRecord,
} from "@/lib/exam-types";
import { TOEFL_EXAM_SOURCES } from "@/lib/toefl-resources";
import { formatClock } from "@/lib/timer";
import type { Attempt } from "@/lib/types";
import { FeedbackReport } from "@/components/FeedbackReport";
import { Alert, PageHeader } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* Small presentational helpers                                        */
/* ------------------------------------------------------------------ */

function BandPill({ band, label }: { band: number; label?: string }) {
  const tone =
    band >= 4.5
      ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-100"
      : band >= 3.5
        ? "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-100"
        : band >= 2.5
          ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100"
          : "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-100";
  return (
    <span className={`inline-flex items-baseline gap-1.5 rounded-2xl border px-4 py-2 ${tone}`}>
      {label && <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>}
      <span className="text-3xl font-extrabold leading-none tabular-nums">{formatBand(band)}</span>
      <span className="text-xs font-semibold opacity-80">/ 6</span>
    </span>
  );
}

function PercentBar({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const tone = clamped >= 78 ? "bg-emerald-600" : clamped >= 54 ? "bg-blue-600" : clamped >= 30 ? "bg-amber-500" : "bg-rose-600";
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={`${Math.round(clamped)} percent`}
    >
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reading / Listening / Build-a-Sentence item review                  */
/* ------------------------------------------------------------------ */

interface ItemGroup {
  stimulus_id: string;
  stimulus_title: string;
  module: string;
  items: ExamItemRecord[];
}

function groupItems(items: ExamItemRecord[]): ItemGroup[] {
  const groups: ItemGroup[] = [];
  const byId = new Map<string, ItemGroup>();
  for (const item of items) {
    let group = byId.get(item.stimulus_id);
    if (!group) {
      group = {
        stimulus_id: item.stimulus_id,
        stimulus_title: item.stimulus_title,
        module: item.module,
        items: [],
      };
      byId.set(item.stimulus_id, group);
      groups.push(group);
    }
    group.items.push(item);
  }
  return groups;
}

function ItemReviewList({ items }: { items: ExamItemRecord[] }) {
  const groups = useMemo(() => groupItems(items), [items]);
  if (groups.length === 0) return null;
  return (
    <div className="space-y-2">
      {groups.map((group, groupIndex) => {
        const correct = group.items.filter((i) => i.correct).length;
        const total = group.items.length;
        const allCorrect = correct === total;
        return (
          <details
            key={`${group.stimulus_id}-${groupIndex}`}
            className="group rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/40"
          >
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-slate-900 marker:text-slate-400 hover:bg-slate-50 dark:text-white dark:hover:bg-slate-800/60">
              <span>
                <span className="muted mr-2 text-xs font-bold uppercase tracking-wide">
                  {group.module}
                </span>
                {group.stimulus_title}
              </span>
              <span
                className={`chip ${
                  allCorrect
                    ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                    : correct === 0
                      ? "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100"
                      : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                }`}
              >
                {correct} / {total} correct
              </span>
            </summary>
            <ol className="space-y-3 border-t border-slate-200 px-4 py-3 dark:border-slate-700">
              {group.items.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-xl border p-3 text-sm ${
                    item.correct
                      ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20"
                      : "border-rose-200 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`chip ${
                        item.correct
                          ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                          : "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100"
                      }`}
                    >
                      {item.correct ? "✓ Correct · 1 pt" : "✗ Incorrect · 0 pts"}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {item.item_label}
                    </span>
                    {item.skill && <span className="muted text-xs">{item.skill}</span>}
                  </div>
                  <p className="mt-2 font-medium leading-relaxed text-slate-900 dark:text-white">
                    {item.prompt}
                  </p>
                  <dl className="mt-2 space-y-1 text-sm">
                    <div className="flex gap-2">
                      <dt className="muted flex-none font-semibold">Your answer:</dt>
                      <dd
                        className={
                          item.correct
                            ? "font-medium text-emerald-800 dark:text-emerald-300"
                            : "font-medium text-rose-800 dark:text-rose-300"
                        }
                      >
                        {item.user_response}
                      </dd>
                    </div>
                    {!item.correct && (
                      <div className="flex gap-2">
                        <dt className="muted flex-none font-semibold">Correct answer:</dt>
                        <dd className="font-medium text-emerald-800 dark:text-emerald-300">
                          {item.expected_response}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <p className="muted mt-2 leading-relaxed">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Why:{" "}
                    </span>
                    {item.explanation}
                  </p>
                </li>
              ))}
            </ol>
          </details>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Writing detail (Build review + full Email / Discussion reports)     */
/* ------------------------------------------------------------------ */

function attemptFromWriting(result: ExamResult, record: WritingExamRecord): Attempt {
  return {
    id: `${result.id}:${record.task_type}`,
    created_at: result.created_at,
    task_type: record.task_type,
    prompt: record.prompt,
    response: record.response,
    feedback: record.feedback,
    time_used_seconds: record.time_used_seconds,
    time_limit_seconds: record.time_limit_seconds,
    submitted_over_time: record.time_used_seconds > record.time_limit_seconds,
  };
}

function WritingTaskReport({
  result,
  record,
  heading,
}: {
  result: ExamResult;
  record: WritingExamRecord;
  heading: string;
}) {
  const attempt = attemptFromWriting(result, record);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">{heading}</h3>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {record.feedback.score}/5 points
          </span>
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {record.word_count} words
          </span>
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            Time used {formatClock(record.time_used_seconds)} of {formatClock(record.time_limit_seconds)}
          </span>
        </div>
      </div>
      {record.response.trim() === "" ? (
        <Alert kind="warn">
          This response was blank, so it received 0 points on the writing task. Review the model
          response and feedback below, then try the task again.
        </Alert>
      ) : null}
      <FeedbackReport feedback={record.feedback} attempt={attempt} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Speaking detail                                                     */
/* ------------------------------------------------------------------ */

function SpeakingItemCard({ record }: { record: SpeakingExamRecord }) {
  const [open, setOpen] = useState(record.scored);
  const feedback = record.feedback;
  return (
    <li className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
      >
        <span className="min-w-0">
          <span className="block font-semibold text-slate-900 dark:text-white">{record.label}</span>
          <span className="muted block truncate text-xs">{record.prompt}</span>
        </span>
        <span className="flex flex-none flex-wrap items-center gap-2">
          {record.scored ? (
            <span
              className={`chip ${
                record.score >= 4
                  ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
                  : record.score === 3
                    ? "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                    : "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100"
              }`}
            >
              {record.score}/5 · {formatClock(record.duration_seconds)}
            </span>
          ) : (
            <span className="chip bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100">
              Unscored · not counted
            </span>
          )}
          <span aria-hidden="true" className="muted text-xs">
            {open ? "Hide ▲" : "Show ▼"}
          </span>
        </span>
      </button>

      {open && (
        <div className="space-y-4 border-t border-slate-200 px-4 py-4 text-sm dark:border-slate-700">
          {record.context && (
            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
              <p className="muted text-xs font-bold uppercase tracking-wide">Scenario</p>
              <p className="mt-1 text-slate-800 dark:text-slate-100">{record.context}</p>
            </div>
          )}
          <div>
            <p className="muted text-xs font-bold uppercase tracking-wide">
              {record.task_type === "listen_repeat" ? "Target sentence" : "Interview question"}
            </p>
            <p className="mt-1 font-medium leading-relaxed text-slate-900 dark:text-white">
              {record.prompt}
            </p>
          </div>
          <div>
            <p className="muted text-xs font-bold uppercase tracking-wide">
              Your transcript ({record.duration_seconds}s response)
            </p>
            {record.transcript ? (
              <blockquote className="mt-1 whitespace-pre-line rounded-lg border-l-4 border-blue-500 bg-blue-50/60 p-3 leading-relaxed text-slate-900 dark:bg-blue-950/30 dark:text-slate-100">
                {record.transcript}
              </blockquote>
            ) : (
              <p className="mt-1 text-slate-700 dark:text-slate-200">
                No transcript was captured or typed. This item is marked unscored and left out of
                the section maximum rather than counted as zero.
              </p>
            )}
          </div>

          {record.scored && (
            <>
              <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Practice score: {feedback.score}/5
                  </span>
                  <span className="muted text-xs">
                    Transcript-based estimate — pronunciation and intonation are not assessed.
                  </span>
                </div>
                <ul className="space-y-2.5">
                  {feedback.dimensions.map((d) => (
                    <li key={d.name}>
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-slate-800 dark:text-slate-100">{d.name}</span>
                        <span className="muted">{d.score}/5</span>
                      </div>
                      <PercentBar percent={(d.score / 5) * 100} />
                      <p className="muted mt-1 text-xs leading-relaxed">{d.comment}</p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                    What worked
                  </p>
                  <ul className="list-disc space-y-1 pl-5 leading-relaxed text-slate-800 dark:text-slate-100">
                    {feedback.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    What to fix
                  </p>
                  <ul className="list-disc space-y-1 pl-5 leading-relaxed text-slate-800 dark:text-slate-100">
                    {feedback.improvements.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {feedback.improvement_feedback.length > 0 && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">
                    Improvement feedback
                  </p>
                  <ol className="list-decimal space-y-1.5 pl-5 leading-relaxed text-slate-800 dark:text-slate-100">
                    {feedback.improvement_feedback.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
            </>
          )}

          {!record.scored && feedback.improvement_feedback.length > 0 && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-800 dark:text-indigo-200">
                How to answer this item next time
              </p>
              <ol className="list-decimal space-y-1.5 pl-5 leading-relaxed text-slate-800 dark:text-slate-100">
                {feedback.improvement_feedback.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>
          )}

          <div>
            <p className="muted text-xs font-bold uppercase tracking-wide">
              {record.task_type === "listen_repeat" ? "Target sentence" : "Model answer"}
            </p>
            <p className="mt-1 whitespace-pre-line rounded-lg bg-slate-50 p-3 leading-relaxed text-slate-800 dark:bg-slate-800/70 dark:text-slate-100">
              {feedback.model_answer}
            </p>
          </div>
        </div>
      )}
    </li>
  );
}

function SpeakingDetail({ section }: { section: SectionResult }) {
  const items = section.speaking_items ?? [];
  const scored = items.filter((i) => i.scored).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="muted text-sm">
          {scored} of {items.length} items scored · {items.length - scored} unscored (excluded from
          the {section.max_raw}-point maximum). Scores come from transcript accuracy, content,
          length, and timing — pronunciation is not assessed.
        </p>
      </div>
      <ul className="space-y-2">
        {items.map((record) => (
          <SpeakingItemCard key={record.item_id} record={record} />
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Per-section block                                                   */
/* ------------------------------------------------------------------ */

function sectionDetail(
  result: ExamResult,
  section: SectionResult,
): React.ReactNode {
  switch (section.section) {
    case "reading":
      return <ItemReviewList items={section.items} />;
    case "listening":
      return <ItemReviewList items={section.items} />;
    case "writing": {
      const email = section.writing?.email;
      const discussion = section.writing?.discussion;
      return (
        <div className="space-y-5">
          <div>
            <h3 className="mb-2 text-lg font-bold text-slate-900 dark:text-white">
              Build a Sentence — item review
            </h3>
            <ItemReviewList items={section.items} />
          </div>
          {email && (
            <WritingTaskReport
              result={result}
              record={email}
              heading="Write an Email — feedback report"
            />
          )}
          {discussion && (
            <WritingTaskReport
              result={result}
              record={discussion}
              heading="Write for an Academic Discussion — feedback report"
            />
          )}
        </div>
      );
    }
    case "speaking":
      return <SpeakingDetail section={section} />;
  }
}

function SectionReport({ result, section }: { result: ExamResult; section: SectionResult }) {
  const spec = SECTION_SPECS[section.section as ExamSectionId];
  const [open, setOpen] = useState(section.section === "writing" || section.section === "speaking" || result.mode === "section");
  const counted = section.max_raw !== section.blueprint_max_raw;
  return (
    <section
      id={`section-${section.section}`}
      className="card space-y-4 scroll-mt-24"
      aria-label={`${spec.label} result`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="muted text-xs font-bold uppercase tracking-wide">
            {spec.label} · {formatClock(section.time_used_seconds)} used of {formatClock(spec.seconds)}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            {section.raw} / {section.max_raw} points
            <span className="muted ml-2 text-base font-medium">
              ({Math.round(section.percent)}%)
            </span>
          </h2>
          <p className="muted mt-1 text-xs">
            {section.breakdown
              .map((b) => `${b.label} ${b.earned}/${b.possible}`)
              .join(" · ")}
            {counted &&
              ` · Scored on ${section.max_raw} of ${section.blueprint_max_raw} official blueprint points because unscored items are excluded.`}
          </p>
        </div>
        <BandPill band={section.band} label="Band" />
      </div>

      <PercentBar percent={section.percent} />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide muted dark:border-slate-700">
              <th className="py-2 pr-3">Module</th>
              <th className="py-2 pr-3">Points</th>
              <th className="py-2 pr-3">Items</th>
              <th className="py-2">Share</th>
            </tr>
          </thead>
          <tbody>
            {section.breakdown.map((b) => {
              const pct = b.possible > 0 ? (b.earned / b.possible) * 100 : 0;
              return (
                <tr key={b.task_type} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2 pr-3 font-medium text-slate-900 dark:text-white">{b.label}</td>
                  <td className="py-2 pr-3 tabular-nums">
                    {b.earned} / {b.possible}
                  </td>
                  <td className="py-2 pr-3 tabular-nums">
                    {b.items_total != null ? (
                      <>
                        {b.items_correct ?? 0} / {b.items_total} correct
                      </>
                    ) : (
                      <span className="muted">rubric-scored</span>
                    )}
                  </td>
                  <td className="py-2">
                    <div className="flex items-center gap-2">
                      <div className="w-24">
                        <PercentBar percent={pct} />
                      </div>
                      <span className="muted w-10 text-right text-xs tabular-nums">
                        {Math.round(pct)}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="btn-secondary !py-1.5 text-sm"
        >
          {open ? "Hide review & feedback ▲" : "Show review & feedback ▼"}
        </button>
        {open && <div className="mt-4">{sectionDetail(result, section)}</div>}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ExamResultPage() {
  const params = useParams<{ id: string }>();
  const { data, ready } = useCoach();

  const result = data.exam_results.find((r) => r.id === params.id);

  if (!ready) {
    return (
      <p className="muted" role="status">
        Loading exam report…
      </p>
    );
  }

  if (!result) {
    return (
      <div className="space-y-4">
        <PageHeader title="Exam report not found" />
        <Alert kind="warn">
          This exam report is no longer saved in this browser. Reports live in local storage and can
          be deleted from the exam overview.{" "}
          <Link href="/exam" className="font-semibold underline">
            Go to the exam overview
          </Link>
          .
        </Alert>
      </div>
    );
  }

  const onlySection =
    result.mode === "section" && result.sections.length === 1 ? result.sections[0]! : null;
  const bands = result.sections.map((s) => s.band);

  return (
    <div className="space-y-6">
      <PageHeader
        title="TOEFL iBT practice exam report"
        subtitle={`${new Date(result.created_at).toLocaleString()} · ${
          result.mode === "full" ? "Full exam" : `Section practice: ${onlySection ? SECTION_SPECS[onlySection.section].label : "—"}`
        } · ${formatClock(result.elapsed_seconds)} elapsed · blueprint v${result.blueprint_version}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/exam" className="btn-primary">
              Take another exam
            </Link>
            <Link href="/progress" className="btn-secondary">
              View progress
            </Link>
          </div>
        }
      />

      {/* Overall score */}
      <section className="card space-y-4" aria-label="Overall result">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="space-y-2">
            <p className="muted text-xs font-bold uppercase tracking-wide">
              {result.mode === "full" ? "Overall result" : "Section practice result"}
            </p>
            {result.mode === "full" && result.overall_band != null ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <BandPill band={result.overall_band} label="Overall band" />
                  <div className="text-sm text-slate-800 dark:text-slate-100">
                    <p>
                      Average of section bands{" "}
                      <strong>
                        {bands.map((b) => formatBand(b)).join(", ")}
                      </strong>{" "}
                      = {(bands.reduce((a, b) => a + b, 0) / bands.length).toFixed(2)}, rounded to
                      the nearest half band.
                    </p>
                    <p className="mt-1">
                      Comparable score:{" "}
                      <strong className="text-lg text-slate-900 dark:text-white">
                        ≈ {result.comparable_score} / 120
                      </strong>{" "}
                      <span className="muted text-xs">
                        (interpolated from the practice band; not an official ETS conversion)
                      </span>
                    </p>
                  </div>
                </div>
              </>
            ) : onlySection ? (
              <div className="flex flex-wrap items-center gap-3">
                <BandPill band={onlySection.band} label="Section band" />
                <p className="max-w-xl text-sm text-slate-800 dark:text-slate-100">
                  {SECTION_SPECS[onlySection.section].label}: {onlySection.raw} of{" "}
                  {onlySection.max_raw} points ({Math.round(onlySection.percent)}%). This was a
                  single-section practice run, so no overall band or 0–120 comparable score is
                  reported.
                </p>
              </div>
            ) : null}
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {result.mode === "full" ? "120 questions in 4 sections" : "Single section"}
            </span>
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Time used {formatClock(result.elapsed_seconds)}
              {result.mode === "full"
                ? ` of ${formatClock(FULL_EXAM_BASE_SECONDS)}`
                : onlySection
                  ? ` of ${formatClock(SECTION_SPECS[onlySection.section].seconds)}`
                  : ""}
            </span>
          </div>
        </div>

        <Alert kind="warn">
          <strong>{EXAM_DISCLAIMER}</strong> Section bands come from this app&apos;s practice cutoff
          table, the overall band is the average of section bands rounded to the nearest half band,
          and the 0–120 comparable number is an approximation for the transition period. Official
          TOEFL scores are issued only by ETS. Question content and audio are original practice
          material.
        </Alert>
      </section>

      {/* Section summary grid */}
      <section aria-label="Section summaries" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {result.sections.map((s) => (
          <a
            key={s.section}
            href={`#section-${s.section}`}
            className="card block space-y-2 transition hover:border-blue-400 dark:hover:border-blue-500"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-slate-900 dark:text-white">
                {SECTION_SPECS[s.section].label}
              </p>
              <span className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                {formatBand(s.band)}
                <span className="muted text-xs font-semibold"> / 6</span>
              </span>
            </div>
            <PercentBar percent={s.percent} />
            <p className="muted text-xs">
              {s.raw} / {s.max_raw} points · {Math.round(s.percent)}% ·{" "}
              {formatClock(s.time_used_seconds)}
            </p>
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
              Review section ↓
            </p>
          </a>
        ))}
      </section>

      {/* Per-section details */}
      <div className="space-y-5">
        {result.sections.map((s) => (
          <SectionReport key={s.section} result={result} section={s} />
        ))}
      </div>

      {/* Advice + sources */}
      <section className="card space-y-3" aria-label="Next steps and sources">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">What to do next</h2>
        <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
          Start with the section that has the lowest band and open its review above. For Reading and
          Listening, read the “Why” line for every missed item before retrying. For Writing, use the
          improvement feedback on your Email and Academic Discussion — they are also saved in your
          writing history. For Speaking, compare your transcript with the target sentence or model
          answer and note the specific words or details you missed. When you are ready, take another
          full exam; each attempt draws a fresh randomized form.
        </p>
        <div className="border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
          <p className="font-semibold text-slate-800 dark:text-slate-100">
            Blueprint sources (ETS)
          </p>
          <ul className="mt-1.5 space-y-1">
            {TOEFL_EXAM_SOURCES.map((s) => (
              <li key={s.id}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300"
                >
                  {s.title}
                </a>{" "}
                — accessed {s.accessed}
              </li>
            ))}
          </ul>
          <p className="mt-2">{result.disclaimer}</p>
        </div>
      </section>
    </div>
  );
}

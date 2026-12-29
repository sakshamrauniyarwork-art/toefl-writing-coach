"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import {
  FULL_EXAM_BASE_SECONDS,
  OFFICIAL_TASK_RANGES,
  PRACTICE_BAND_TABLE,
  PRACTICE_PICK_COUNTS,
  SECTION_ITEM_COUNTS,
  SECTION_ORDER_SPECS,
  SECTION_SPECS,
  formatBand,
} from "@/lib/exam-blueprint";
import {
  clearActiveExamSession,
  loadActiveExamSession,
  newActiveExamSession,
  saveActiveExamSession,
} from "@/lib/exam-session";
import type { ActiveExamSession, ExamSectionId } from "@/lib/exam-types";
import { TOEFL_EXAM_SOURCES } from "@/lib/toefl-resources";
import { formatClock } from "@/lib/timer";
import { Alert, PageHeader } from "@/components/ui";

function randomSeed(): number {
  try {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0]!;
  } catch {
    return Math.floor(Math.random() * 0xffffffff);
  }
}

export default function ExamOverviewPage() {
  const router = useRouter();
  const { data, ready, deleteExamResult } = useCoach();
  const [untimed, setUntimed] = useState(false);
  const [active, setActive] = useState<ActiveExamSession | null>(null);
  const [checkedActive, setCheckedActive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    setActive(loadActiveExamSession());
    setCheckedActive(true);
  }, []);

  function launch(mode: "full" | "section", sectionOnly?: ExamSectionId) {
    if (loadActiveExamSession()) {
      setActive(loadActiveExamSession());
      setCheckedActive(true);
      return;
    }
    const session = newActiveExamSession({
      seed: randomSeed(),
      mode,
      sectionOnly,
      untimed,
    });
    saveActiveExamSession(session);
    setActive(session);
    setCheckedActive(true);
    router.push("/exam/run");
  }

  function discardActive() {
    clearActiveExamSession();
    setActive(null);
  }

  const results = [...data.exam_results].reverse();
  const activeSpec = active ? SECTION_SPECS[active.current_section] : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Full TOEFL iBT practice exam"
        subtitle="2026 four-section blueprint: Reading → Listening → Writing → Speaking, with official-style timings, question counts, and scored reports."
      />

      {/* Active attempt resume banner */}
      {checkedActive && active && activeSpec && (
        <section
          className="card space-y-3 border-indigo-300 bg-indigo-50/60 dark:border-indigo-800 dark:bg-indigo-950/30"
          aria-label="Exam in progress"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="chip bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100">
                Exam in progress
              </p>
              <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">
                {active.mode === "full" ? "Full exam" : "Section practice"} ·{" "}
                {activeSpec.label}
                {active.section_started_at == null ? " (on directions)" : ""}
              </h2>
              <p className="muted text-sm">
                {active.completed.length} section{active.completed.length === 1 ? "" : "s"} finished
                {" · "}
                {active.untimed ? "untimed practice" : "timed"} · saved in this browser
                {active.section_started_at != null
                  ? " · the section clock keeps running while you are away."
                  : "."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" onClick={() => router.push("/exam/run")}>
                Resume exam →
              </button>
              <button type="button" className="btn-secondary" onClick={discardActive}>
                Discard attempt
              </button>
            </div>
          </div>
          <p className="muted text-xs">
            Only one attempt can be in progress at a time. Finish or discard it before starting a
            new exam or section practice.
          </p>
        </section>
      )}

      {/* Start controls */}
      <section className="card space-y-4" aria-label="Start an exam">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Start a full exam</h2>
            <p className="muted mt-1 max-w-2xl text-sm">
              One fresh randomized form drawn from the app&apos;s original question banks:{" "}
              {SECTION_ITEM_COUNTS.reading} Reading + {SECTION_ITEM_COUNTS.listening} Listening +{" "}
              {SECTION_ITEM_COUNTS.writing} Writing + {SECTION_ITEM_COUNTS.speaking} Speaking ={" "}
              <strong className="text-slate-900 dark:text-white">120 questions</strong> in about{" "}
              {Math.round(FULL_EXAM_BASE_SECONDS / 60)} minutes. Sections run in the official order
              and submit one at a time; there are no breaks and no going back to a finished
              section.
            </p>
          </div>
          <button
            type="button"
            className="btn-primary"
            disabled={!checkedActive || active !== null}
            onClick={() => launch("full")}
          >
            Start full exam →
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/40">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
            <input
              type="checkbox"
              checked={!untimed}
              onChange={(e) => setUntimed(!e.target.checked)}
              className="h-4 w-4 rounded border-slate-400"
            />
            Timed exam (recommended — matches the 30 / 29 / 23 / 8 minute section limits)
          </label>
          <span className="muted text-xs">
            {untimed
              ? "Untimed: no section countdowns, no auto-submit, and speaking countdowns are off. Manual submission still moves in order."
              : "Timed: each section counts down like the real test. Running out of time auto-submits Reading, Listening, and Writing."}
          </span>
        </div>
      </section>

      {/* Blueprint */}
      <section aria-labelledby="blueprint-heading" className="space-y-3">
        <div>
          <h2 id="blueprint-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            2026 exam blueprint in this app
          </h2>
          <p className="muted text-sm">
            Official item counts and times are shown next to what each practice form contains. Every
            question, passage, audio script, and prompt is original practice material written for
            this app — none is an ETS test item.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {SECTION_ORDER_SPECS.map((spec, index) => (
            <article key={spec.id} className="card flex flex-col gap-4" aria-label={`${spec.label} blueprint`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="muted text-xs font-bold uppercase tracking-wide">
                    Section {index + 1} · {formatClock(spec.seconds)}
                  </p>
                  <h3 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-white">
                    {spec.label}
                  </h3>
                </div>
                <span className="chip bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100">
                  {spec.item_count} questions
                </span>
              </div>
              <p className="muted text-sm">{spec.claim}</p>
              <ul className="space-y-2">
                {spec.modules.map((m) => (
                  <li
                    key={m.task_type}
                    className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">{m.label}</span>
                      <span className="flex flex-wrap gap-1.5">
                        <span
                          className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          title="Number of items in the official 2026 blueprint (range where ETS publishes one)"
                        >
                          Official: {m.official_items}
                        </span>
                        <span className="chip bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
                          This form: {m.practice_items}
                        </span>
                      </span>
                    </div>
                    <p className="muted mt-1 text-sm">{m.description}</p>
                    <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-200">
                      <strong>Tip:</strong> {m.tip}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
                <p className="muted text-xs">
                  Practice form:{" "}
                  {spec.id === "reading"
                    ? `${PRACTICE_PICK_COUNTS.reading.complete_words_passages} Complete-the-Words passages, ${PRACTICE_PICK_COUNTS.reading.daily_life_sets} Daily Life sets, ${PRACTICE_PICK_COUNTS.reading.academic_passages} Academic passages`
                    : spec.id === "listening"
                      ? `${PRACTICE_PICK_COUNTS.listening.choose_response} responses, ${PRACTICE_PICK_COUNTS.listening.conversations} conversations, ${PRACTICE_PICK_COUNTS.listening.announcements} announcements, ${PRACTICE_PICK_COUNTS.listening.talks} academic talks`
                      : spec.id === "writing"
                        ? `${PRACTICE_PICK_COUNTS.writing.build_sentences} Build a Sentence items, 1 Email, 1 Academic Discussion`
                        : `${PRACTICE_PICK_COUNTS.speaking.listen_repeat} Listen and Repeat items, 1 Take an Interview set (${spec.modules[1]!.practice_items} questions)`}
                </p>
                <button
                  type="button"
                  className="btn-secondary !py-1.5 text-sm"
                  disabled={!checkedActive || active !== null}
                  onClick={() => launch("section", spec.id)}
                >
                  Practice {spec.label} only
                </button>
              </div>
            </article>
          ))}
        </div>
        <p className="muted text-xs">
          Official task ranges: {OFFICIAL_TASK_RANGES.map((r) => `${r.task} ${r.items}`).join(" · ")}.
          Where ETS publishes a range, the practice form uses the exact official total for the
          section.
        </p>
      </section>

      {/* Scoring */}
      <section className="card space-y-4" aria-labelledby="scoring-heading">
        <h2 id="scoring-heading" className="text-lg font-bold text-slate-900 dark:text-white">
          How the practice exam is scored
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="space-y-2 text-sm text-slate-800 dark:text-slate-100">
            <h3 className="font-bold">Points in each section</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>Reading &amp; Listening:</strong> 1 point per correct answer (50 and 47
                possible in a full form).
              </li>
              <li>
                <strong>Writing:</strong> 10 Build a Sentence items × 1 point, plus Write an Email
                (0–5) and Write for an Academic Discussion (0–5) — 20 possible.
              </li>
              <li>
                <strong>Speaking:</strong> 11 spoken answers × 0–5 — 55 possible. Scored from the
                written transcript and response time, never from audio or pronunciation. Skipped or
                empty items are marked unscored and left out of the maximum.
              </li>
            </ul>
            <p className="muted text-xs">
              Email and Discussion are graded by the built-in practice rater, or by the AI grader
              when <code>GRADING_MODEL</code> is configured on the server. Both use the same rubric,
              caps, and improvement feedback.
            </p>
          </div>
          <div className="space-y-2 text-sm text-slate-800 dark:text-slate-100">
            <h3 className="font-bold">Percent → section band (1–6)</h3>
            <p className="muted text-xs">
              Each section&apos;s percentage is mapped to an approximate half-band on the 1–6 scale
              using this practice table:
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide muted dark:border-slate-700">
                    <th className="py-1.5 pr-3">Section score</th>
                    <th className="py-1.5">Band</th>
                  </tr>
                </thead>
                <tbody>
                  {PRACTICE_BAND_TABLE.map((row, i) => {
                    const upper = i === 0 ? 100 : PRACTICE_BAND_TABLE[i - 1]!.min - 1;
                    return (
                      <tr key={row.band} className="border-b border-slate-100 dark:border-slate-800">
                        <td className="py-1.5 pr-3 font-medium">
                          {row.min === upper ? `${row.min}%` : `${row.min}–${upper}%`}
                        </td>
                        <td className="py-1.5 font-bold">{formatBand(row.band)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="space-y-2 text-sm text-slate-800 dark:text-slate-100">
            <h3 className="font-bold">Overall band and comparable score</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                The <strong>overall band</strong> is the average of the four section bands, rounded
                to the nearest half band (for example 4.0, 4.5, 5.0).
              </li>
              <li>
                For a full exam the report also shows an approximate{" "}
                <strong>0–120 comparable score</strong> (for example band 4 ≈ 72, band 5 ≈ 95, band
                6 ≈ 120) for students used to the older scale during the transition period.
              </li>
              <li>
                Single-section practice reports show that section&apos;s band only — no overall band
                or comparable score is invented from one section.
              </li>
            </ul>
            <Alert kind="warn">
              These bands, cutoffs, and the 0–120 number are this app&apos;s practice estimates, not
              official ETS scores or conversions. Only an official TOEFL test can report an official
              score.
            </Alert>
          </div>
        </div>
      </section>

      {/* Past results */}
      <section className="card space-y-4" aria-labelledby="results-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="results-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Your exam results
          </h2>
          <span className="muted text-xs">Saved in this browser · last 50 kept</span>
        </div>
        {!ready ? (
          <p className="muted text-sm">Loading results…</p>
        ) : results.length === 0 ? (
          <p className="muted text-sm">
            No completed exams yet. Start a full exam or a single-section practice above, and your
            scored report will appear here.
          </p>
        ) : (
          <ul className="space-y-3">
            {results.map((r) => {
              const only = r.sections.length === 1 ? r.sections[0] : null;
              return (
                <li
                  key={r.id}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {r.mode === "full"
                          ? "Full exam"
                          : `Section practice: ${only ? SECTION_SPECS[only.section].label : "—"}`}
                      </p>
                      <p className="muted text-xs">
                        {new Date(r.created_at).toLocaleString()} ·{" "}
                        {formatClock(r.elapsed_seconds)} elapsed · blueprint v{r.blueprint_version}
                      </p>
                      {r.mode === "full" && r.overall_band != null && (
                        <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                          Overall band {formatBand(r.overall_band)}
                          {r.comparable_score != null && (
                            <span className="muted font-normal">
                              {" "}
                              · ≈ {r.comparable_score}/120 comparable (practice estimate)
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link href={`/exam/result/${r.id}`} className="btn-primary !py-1.5 text-sm">
                        View report →
                      </Link>
                      {confirmDelete === r.id ? (
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className="text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
                            onClick={() => {
                              deleteExamResult(r.id);
                              setConfirmDelete(null);
                            }}
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-slate-600 hover:underline dark:text-slate-300"
                            onClick={() => setConfirmDelete(null)}
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="text-xs font-semibold text-slate-600 hover:text-red-700 hover:underline dark:text-slate-300 dark:hover:text-red-300"
                          onClick={() => setConfirmDelete(r.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {r.sections.map((s) => (
                      <span
                        key={s.section}
                        className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        {SECTION_SPECS[s.section].label}: {s.raw}/{s.max_raw} · band{" "}
                        {formatBand(s.band)}
                      </span>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Honest limits + sources */}
      <section className="card space-y-3" aria-labelledby="limits-heading">
        <h2 id="limits-heading" className="text-lg font-bold text-slate-900 dark:text-white">
          What is close to the real test — and what is still practice
        </h2>
        <div className="grid gap-4 text-sm text-slate-800 dark:text-slate-100 md:grid-cols-2">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Same four sections in the same order with the same item totals (50 / 47 / 12 / 11) and timings (30 / 29 / 23 / 8 minutes).</li>
            <li>Same task types, per-item scoring weights, 1–6 half-band section scores, and overall average rounded to the nearest half band.</li>
            <li>Listening audio plays once with questions hidden until it ends; Writing moves forward through Build a Sentence → Email → Discussion.</li>
          </ul>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Audio is your browser&apos;s synthesized speech, not recorded ETS voices or real test audio, and accents are limited to the voices installed on your device.</li>
            <li>Speaking is scored from a transcript (typed or speech-recognized), so pronunciation, intonation, and fluency cannot be judged like a human rater would.</li>
            <li>Band cutoffs and the 0–120 comparable number are practice approximations. Question content is original, so absolute scores are only a directional guide.</li>
          </ul>
        </div>
        <div className="border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300">
          <p className="font-semibold text-slate-800 dark:text-slate-100">Blueprint sources (ETS)</p>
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
          <p className="mt-2">
            Official pages are referenced for structure, timing, and scoring rules only. No ETS test
            questions, passages, audio, or prompts are reproduced in this app.
          </p>
        </div>
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  averageScorePerTask,
  criterionAverages,
  practiceStreak,
  useCoach,
} from "@/hooks/useCoach";
import { usePromptGenerator } from "@/hooks/usePromptGenerator";
import { useAiConfig } from "@/hooks/useAiConfig";
import { EmptyState, PageHeader, Alert } from "@/components/ui";
import { ScoreBadge } from "@/components/ScoreBadge";

function DashboardContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, ready, startMixedSession, startTargetedPractice, updateSettings } = useCoach();
  const { generate, loading, error } = usePromptGenerator();
  const aiConfig = useAiConfig();
  const [starting, setStarting] = useState<string | null>(null);

  // Support "Practice my weakest area" arriving via query params.
  useEffect(() => {
    if (!ready) return;
    const target = params.get("target");
    const task = params.get("task");
    if (!target || (task !== "email" && task !== "discussion")) return;
    startTargetedPractice(task, target);
    router.replace("/");
  }, [ready, params, router, startTargetedPractice]);

  async function startTask(task: "email" | "discussion") {
    setStarting(task);
    const prompt = await generate(task);
    setStarting(null);
    if (prompt) router.push("/prompt");
  }

  async function startMixed() {
    setStarting("mixed");
    const prompt = await generate("email");
    setStarting(null);
    if (prompt) {
      startMixedSession();
      router.push("/prompt?mixed=1");
    }
  }

  const attempts = data.attempts;
  const emailAvg = averageScorePerTask(attempts, "email");
  const discussionAvg = averageScorePerTask(attempts, "discussion");
  const criteria = criterionAverages(attempts);
  const weakest = criteria[0] ?? null;
  const strongest = criteria[criteria.length - 1] ?? null;
  const streak = practiceStreak(attempts);
  const lastFive = attempts.slice(-5).reverse();
  const busy = loading || starting !== null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="TOEFL Writing Coach"
        subtitle="Full 2026 iBT practice exam — Reading, Listening, Writing & Speaking — plus focused Email and Academic Discussion practice"
      />

      {error && <Alert kind="error">{error}</Alert>}

      {aiConfig && (!aiConfig.prompt_ai || !aiConfig.grading_ai) && (
        <Alert kind="info">
          {!aiConfig.prompt_ai &&
            "Built-in prompt bank is active: new tasks come from the app's local bank of original prompts. "}
          {!aiConfig.grading_ai &&
            "The built-in practice rater grades submissions with transparent rules — no API key needed. "}
          For AI-generated prompts and fuller AI grading, add{" "}
          {[
            ...(aiConfig.prompt_ai ? [] : ["LLM_API_KEY", "QUESTION_MODEL"]),
            ...(aiConfig.grading_ai ? [] : ["LLM_API_KEY", "GRADING_MODEL"]),
          ]
            .filter((name, index, all) => all.indexOf(name) === index)
            .map((name, index, all) => (
              <span key={name}>
                <code className="font-semibold">{name}</code>
                {index < all.length - 2 ? ", " : index === all.length - 2 ? ", and " : ""}
              </span>
            ))}{" "}
          to <code className="font-semibold">.env.local</code> and restart the dev server.
        </Alert>
      )}

      <section
        className="card flex flex-wrap items-center justify-between gap-4 border-blue-300 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/30"
        aria-label="Full practice exam"
      >
        <div>
          <p className="chip bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-100">
            Full exam mode
          </p>
          <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-white">
            Take the full 2026 TOEFL iBT practice exam
          </h2>
          <p className="muted mt-1 max-w-2xl text-sm">
            Reading (50) · Listening (47) · Writing (12) · Speaking (11) — 120 questions in about
            90 minutes, in the official section order with a timer for each section, Build a
            Sentence, Listen and Repeat, and Take an Interview included. Get a scored report with
            review of every section, all offline with no API key needed.
          </p>
        </div>
        <Link href="/exam" className="btn-primary">
          Open exam mode →
        </Link>
      </section>

      <section aria-labelledby="start-heading">
        <h2 id="start-heading" className="mb-3 text-lg font-bold text-slate-900 dark:text-white">
          Start writing practice
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => startTask("email")}
            className="card flex flex-col items-start gap-2 text-left transition hover:border-blue-500 disabled:opacity-60"
          >
            <span className="chip bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200">7:00</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              {starting === "email" ? "Creating prompt…" : "Email practice"}
            </span>
            <span className="muted text-sm">
              Original academic or social email with three instructions and tone feedback.
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => startTask("discussion")}
            className="card flex flex-col items-start gap-2 text-left transition hover:border-teal-500 disabled:opacity-60"
          >
            <span className="chip bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200">10:00</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              {starting === "discussion" ? "Creating prompt…" : "Academic Discussion practice"}
            </span>
            <span className="muted text-sm">
              Take a position, support it, and engage with two classmates in 100+ words.
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={startMixed}
            className="card flex flex-col items-start gap-2 text-left transition hover:border-indigo-500 disabled:opacity-60"
          >
            <span className="chip bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">5 prompts</span>
            <span className="text-lg font-bold text-slate-900 dark:text-white">
              {starting === "mixed" ? "Creating prompt…" : "Mixed session (5 prompts)"}
            </span>
            <span className="muted text-sm">
              Alternate email and discussion prompts to build stamina and flexibility.
            </span>
          </button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Overview statistics">
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Email average</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {emailAvg === null ? "—" : emailAvg.toFixed(1)}
          </p>
          <p className="muted text-xs">out of 5</p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Discussion average</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            {discussionAvg === null ? "—" : discussionAvg.toFixed(1)}
          </p>
          <p className="muted text-xs">out of 5</p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Strongest criterion</p>
          <p className="mt-2 text-lg font-bold text-emerald-700 dark:text-emerald-300">
            {strongest ? strongest.name : "—"}
          </p>
          <p className="muted text-xs">{strongest ? `${strongest.average.toFixed(1)}/5 average` : "No attempts yet"}</p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Weakest criterion</p>
          <p className="mt-2 text-lg font-bold text-rose-700 dark:text-rose-300">
            {weakest ? weakest.name : "—"}
          </p>
          <p className="muted text-xs">{weakest ? `${weakest.average.toFixed(1)}/5 average` : "No attempts yet"}</p>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-[2fr_1fr]" aria-label="Recent scores and streak">
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Last 5 scores</h2>
            <Link href="/history" className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">
              View history
            </Link>
          </div>
          {lastFive.length === 0 ? (
            <EmptyState
              title="No attempts yet"
              body="Choose a practice task above to generate an original prompt and receive detailed, calibrated feedback."
            />
          ) : (
            <ul className="space-y-3">
              {lastFive.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/feedback/${a.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-blue-400 dark:border-slate-700"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {a.task_type === "email" ? "Write an Email" : "Academic Discussion"}
                      </p>
                      <p className="muted text-xs">
                        {new Date(a.created_at).toLocaleString()} · {a.feedback.word_count} words
                      </p>
                    </div>
                    <ScoreBadge score={a.feedback.score} size="sm" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Practice streak</h2>
            <p className="mt-4 text-5xl font-extrabold text-blue-700 dark:text-blue-300">{streak}</p>
            <p className="muted mt-1 text-sm">{streak === 1 ? "day in a row" : "days in a row"}</p>
          </div>
          <div className="mt-6 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-700">
            <p className="muted">Current difficulty: <strong className="text-slate-900 dark:text-white">{data.settings.difficulty}</strong></p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={data.settings.default_timer_on}
                onChange={(e) => updateSettings({ default_timer_on: e.target.checked })}
                className="h-4 w-4 rounded border-slate-400"
              />
              <span className="text-slate-800 dark:text-slate-100">Default timer on</span>
            </label>
            <Link href="/settings" className="inline-block text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">
              All settings
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <DashboardContent />
    </Suspense>
  );
}

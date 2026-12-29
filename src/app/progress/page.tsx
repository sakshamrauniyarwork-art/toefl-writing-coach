"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { averageScorePerTask, criterionAverages, useCoach } from "@/hooks/useCoach";
import { usePromptGenerator } from "@/hooks/usePromptGenerator";
import { CRITERION_TARGETS } from "@/lib/constants";
import { CriterionBarChart, ScoreLineChart } from "@/components/ProgressCharts";
import { Alert, PageHeader } from "@/components/ui";
import type { TaskType } from "@/lib/types";

export default function ProgressPage() {
  const router = useRouter();
  const { data, ready, startTargetedPractice } = useCoach();
  const { generate, loading, error } = usePromptGenerator();
  const [practicing, setPracticing] = useState(false);

  const attempts = data.attempts;
  const averages = useMemo(() => criterionAverages(attempts), [attempts]);
  const weakest = averages[0] ?? null;
  const emailAvg = averageScorePerTask(attempts, "email");
  const discussionAvg = averageScorePerTask(attempts, "discussion");
  const last10 = attempts.slice(-10);

  async function practiceWeakest() {
    if (!weakest) return;
    setPracticing(true);
    const recommendation = CRITERION_TARGETS[weakest.name];
    const task: TaskType = recommendation?.task_type ?? "discussion";
    startTargetedPractice(task, weakest.name);
    const prompt = await generate(task, { target_criterion: weakest.name });
    setPracticing(false);
    if (prompt) {
      router.push(`/prompt?task=${task}&target=${encodeURIComponent(weakest.name)}`);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Progress" subtitle="Spot patterns across your attempts and drill what needs the most work." />

      {error && <Alert kind="error">{error}</Alert>}

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Averages over last 10 attempts">
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Email avg (last 10)</p>
          <p className="mt-2 text-3xl font-bold text-blue-700 dark:text-blue-300">
            {emailAvg === null ? "—" : emailAvg.toFixed(1)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Discussion avg (last 10)</p>
          <p className="mt-2 text-3xl font-bold text-teal-700 dark:text-teal-300">
            {discussionAvg === null ? "—" : discussionAvg.toFixed(1)}
          </p>
        </div>
        <div className="card">
          <p className="muted text-xs font-semibold uppercase tracking-wide">Attempts charted</p>
          <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">{last10.length}</p>
        </div>
      </section>

      {!ready ? (
        <p className="muted">Loading progress…</p>
      ) : (
        <ScoreLineChart attempts={last10} />
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <CriterionBarChart averages={averages} />
        <section className="card flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recommended next step</h2>
            {weakest ? (
              <>
                <p className="mt-3 text-base font-semibold text-rose-700 dark:text-rose-300">
                  Focus on {weakest.name} ({weakest.average.toFixed(1)}/5)
                </p>
                <p className="muted mt-2 text-sm">
                  {CRITERION_TARGETS[weakest.name]?.hint ?? "Practice this criterion with a targeted prompt."}
                </p>
                <p className="muted mt-2 text-xs">
                  Recommended prompt: {CRITERION_TARGETS[weakest.name]?.task_type === "email" ? "Write an Email" : "Academic Discussion"}.
                </p>
              </>
            ) : (
              <p className="muted mt-3 text-sm">
                Complete a few practice attempts so we can identify your weakest criterion.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={practiceWeakest}
            disabled={!weakest || practicing || loading}
            className="btn-primary mt-6 self-start disabled:opacity-50"
          >
            {practicing || loading ? "Creating targeted prompt…" : "Practice my weakest area"}
          </button>
        </section>
      </div>
    </div>
  );
}

"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import { usePromptGenerator } from "@/hooks/usePromptGenerator";
import { CRITERION_TARGETS } from "@/lib/constants";
import { FeedbackReport } from "@/components/FeedbackReport";
import { Alert, PageHeader } from "@/components/ui";

export default function FeedbackPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, ready, startTargetedPractice, nextSessionStep } = useCoach();
  const { generate, loading } = usePromptGenerator();
  const [practicing, setPracticing] = useState(false);

  const attempt = data.attempts.find((a) => a.id === params.id);

  if (!ready) return <p className="muted">Loading feedback…</p>;
  if (!attempt) {
    return (
      <div className="space-y-4">
        <PageHeader title="Feedback not found" />
        <Alert kind="warn">
          This attempt is no longer in your history.{" "}
          <button type="button" className="underline font-semibold" onClick={() => router.push("/history")}>
            Go to history
          </button>
        </Alert>
      </div>
    );
  }

  const weakest = [...attempt.feedback.criteria].sort((a, b) => a.score - b.score)[0];
  const targetCriterion = weakest?.name ?? attempt.target_criterion;

  async function practiceNext() {
    if (!targetCriterion) return;
    setPracticing(true);
    const recommended = CRITERION_TARGETS[targetCriterion];
    const task = recommended?.task_type ?? attempt!.task_type;
    startTargetedPractice(task, targetCriterion);
    const prompt = await generate(task, { target_criterion: targetCriterion });
    setPracticing(false);
    if (prompt) {
      router.push(`/prompt?task=${task}&target=${encodeURIComponent(targetCriterion)}`);
    }
  }

  function continueMixedSession() {
    const next = nextSessionStep();
    if (next) router.push("/prompt?mixed=1&new=1");
    else router.push("/progress");
  }

  return (
    <div className="space-y-4">
      {data.session && data.session.queue.length > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-950 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-100">
          <span>
            Mixed session: prompt {Math.min(data.session.index + 1, data.session.queue.length)} of {data.session.queue.length}
          </span>
          <button type="button" onClick={continueMixedSession} className="btn-primary !py-1.5">
            {data.session.index + 1 >= data.session.queue.length ? "Finish session" : "Next prompt in session →"}
          </button>
        </div>
      )}
      <FeedbackReport
        feedback={attempt.feedback}
        attempt={attempt}
        onPracticeNext={practiceNext}
        practicing={practicing || loading}
      />
    </div>
  );
}

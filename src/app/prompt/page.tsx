"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import { usePromptGenerator } from "@/hooks/usePromptGenerator";
import { PromptCard } from "@/components/PromptCard";
import { Alert, PageHeader } from "@/components/ui";
import type { Difficulty, TaskType } from "@/lib/types";

function PromptContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, ready, setActivePrompt } = useCoach();
  const { generate, loading, error, notice } = usePromptGenerator();
  const initialised = useRef(false);

  const mixed = params.get("mixed") === "1";
  const target = params.get("target") ?? data.session?.target_criterion;
  const sessionTask = data.session?.queue[data.session.index];
  const activePrompt = data.active_prompt;
  const wantsFresh = params.get("new") === "1";
  const [difficulty, setDifficulty] = useState<Difficulty>(data.settings.difficulty);
  const taskType: TaskType =
    wantsFresh && sessionTask ? sessionTask : activePrompt?.type ?? sessionTask ?? "email";

  useEffect(() => {
    if (!ready || initialised.current) return;
    initialised.current = true;
    // Keep the current prompt when returning from the workspace; only generate
    // when there is no active prompt or the URL explicitly asks for a fresh one.
    if (!data.active_prompt || wantsFresh) {
      void loadPrompt(taskType, difficulty);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  async function loadPrompt(type: TaskType, difficulty: Difficulty) {
    const prompt = await generate(type, { difficulty, target_criterion: target ?? undefined });
    if (prompt) setActivePrompt(prompt);
  }

  async function regenerateWithDifficulty(nextDifficulty: Difficulty) {
    setDifficulty(nextDifficulty);
    await loadPrompt(taskType, nextDifficulty);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title="Your prompt"
        subtitle={
          mixed && data.session
            ? `Mixed session · prompt ${data.session.index + 1} of ${data.session.queue.length}`
            : target
              ? `Targeted practice: ${target}`
              : "Read carefully before you start the timer."
        }
      />

      {mixed && data.session && (
        <ol className="flex gap-2" aria-label="Mixed session progress">
          {data.session.queue.map((t, i) => (
            <li
              key={i}
              className={`h-2 flex-1 rounded-full ${
                i < data.session!.index
                  ? "bg-emerald-500"
                  : i === data.session!.index
                    ? "bg-blue-600"
                    : "bg-slate-200 dark:bg-slate-700"
              }`}
              aria-label={`Prompt ${i + 1}: ${t}${i === data.session!.index ? " (current)" : ""}`}
            />
          ))}
        </ol>
      )}

      {error && <Alert kind="error">{error}</Alert>}
      {!loading && notice && <Alert kind="info">{notice}</Alert>}

      {loading || !activePrompt ? (
        <div className="card text-center" role="status" aria-live="polite">
          <p className="text-lg font-semibold text-slate-900 dark:text-white">
            {loading ? "Writing an original prompt…" : "Preparing your prompt…"}
          </p>
          <p className="muted mt-1 text-sm">Fresh scenarios are generated every time.</p>
        </div>
      ) : (
        <>
          <PromptCard prompt={activePrompt} />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={() => router.push("/write")}
              className="btn-primary"
            >
              Start writing →
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => loadPrompt(taskType, difficulty)}
              className="btn-secondary"
            >
              {loading ? "Generating…" : "New prompt"}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-700">
            <span className="muted">Difficulty feedback:</span>
            <button
              type="button"
              disabled={loading}
              onClick={() => regenerateWithDifficulty("hard")}
              className="btn-ghost !py-1.5"
            >
              Too easy → make it harder
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => regenerateWithDifficulty("standard")}
              className="btn-ghost !py-1.5"
            >
              Too hard → make it standard
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function PromptPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <PromptContent />
    </Suspense>
  );
}

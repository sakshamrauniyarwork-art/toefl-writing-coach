"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import { useAiConfig } from "@/hooks/useAiConfig";
import { TimerDisplay, useWritingTimer } from "@/components/Timer";
import { Alert, PageHeader, TaskBadge } from "@/components/ui";
import { DISCUSSION_MIN_WORDS, MAX_RESPONSE_WORDS, TIMER_AMBER_AT_SECONDS } from "@/lib/constants";
import { countWords } from "@/lib/words";
import { formatClock } from "@/lib/timer";
import type { Attempt, Prompt } from "@/lib/types";

export default function WritePage() {
  const router = useRouter();
  const {
    data,
    ready,
    addAttempt,
    clearDraftFor,
    saveDraftFor,
  } = useCoach();

  const prompt: Prompt | null = data.active_prompt;
  const draftKey = prompt?.type;

  const [response, setResponse] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [checkedInstructions, setCheckedInstructions] = useState<boolean[]>([false, false, false]);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);
  const [confirmShort, setConfirmShort] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const aiConfig = useAiConfig();
  const restElapsedRef = useRef(0);
  const submittedRef = useRef(false);

  // Restore a matching draft once on mount.
  useEffect(() => {
    if (!ready || hydrated || !prompt || !draftKey) return;
    setHydrated(true);
    const draft = data.drafts[draftKey];
    setTimerEnabled(data.settings.default_timer_on);
    if (draft && JSON.stringify(draft.prompt) === JSON.stringify(prompt)) {
      setResponse(draft.response);
      setStartedAt(draft.started_at);
      setCheckedInstructions(
        draft.checked_instructions.length === 3 ? draft.checked_instructions : [false, false, false],
      );
      restElapsedRef.current = draft.elapsed_seconds;
      setTimerEnabled(draft.timer_enabled);
      if (draft.response.trim() || draft.started_at) {
        setRestoredNotice(
          `Draft restored from ${new Date(draft.saved_at).toLocaleTimeString()}.`,
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, hydrated, prompt]);

  const limitSeconds = prompt?.time_limit_seconds ?? 420;
  const timer = useWritingTimer(limitSeconds, timerEnabled, startedAt, restElapsedRef.current);

  const persistDraft = useCallback(() => {
    if (!prompt || !draftKey || !hydrated || submittedRef.current) return;
    saveDraftFor(draftKey, {
      prompt,
      response,
      started_at: startedAt,
      elapsed_seconds: timer.elapsed_seconds,
      timer_enabled: timerEnabled,
      checked_instructions: checkedInstructions,
      target_criterion: data.session?.target_criterion,
      saved_at: Date.now(),
    });
  }, [prompt, draftKey, hydrated, saveDraftFor, response, startedAt, timer.elapsed_seconds, timerEnabled, checkedInstructions, data.session?.target_criterion]);

  // Autosave every 5 seconds.
  useEffect(() => {
    if (!hydrated) return;
    const id = window.setInterval(persistDraft, 5000);
    return () => window.clearInterval(id);
  }, [hydrated, persistDraft]);

  // Save on tab close / navigation away.
  useEffect(() => {
    const onHide = () => persistDraft();
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      persistDraft();
    };
  }, [persistDraft]);

  const wordCount = useMemo(() => countWords(response), [response]);

  async function submit() {
    if (!prompt || submitting) return;
    if (wordCount > MAX_RESPONSE_WORDS) {
      setError(`Responses over ${MAX_RESPONSE_WORDS} words cannot be graded. Please shorten your writing.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    const elapsed = timer.elapsed_seconds;
    const overTime = timerEnabled && elapsed > limitSeconds;
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          response,
          time_used_seconds: elapsed,
          time_limit_seconds: limitSeconds,
        }),
      });
      const json = (await res.json()) as { feedback?: Attempt["feedback"]; error?: string };
      if (!res.ok || !json.feedback) {
        throw new Error(json.error ?? "Could not grade your response.");
      }
      const attempt: Attempt = {
        id: crypto.randomUUID(),
        created_at: new Date().toISOString(),
        task_type: prompt.type,
        prompt,
        response,
        feedback: json.feedback,
        time_used_seconds: elapsed,
        time_limit_seconds: limitSeconds,
        submitted_over_time: overTime,
        target_criterion: data.session?.target_criterion,
      };
      submittedRef.current = true;
      addAttempt(attempt);
      clearDraftFor(prompt.type);
      router.push(`/feedback/${attempt.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not grade your response.");
      setSubmitting(false);
    }
  }

  if (!ready || !hydrated) {
    return <p className="muted">Loading workspace…</p>;
  }
  if (!prompt) {
    return (
      <Alert kind="warn">
        No active prompt. <button type="button" className="underline font-semibold" onClick={() => router.push("/")}>Return to dashboard</button> to start a task.
      </Alert>
    );
  }

  const isEmail = prompt.type === "email";
  const discussionProgress = Math.min(100, (wordCount / DISCUSSION_MIN_WORDS) * 100);
  const showTimeUp = timerEnabled && timer.expired;

  function handleSubmitClick() {
    if (!isEmail && wordCount < DISCUSSION_MIN_WORDS && !confirmShort) {
      setConfirmShort(true);
      return;
    }
    void submit();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Writing workspace"
        subtitle={isEmail ? "Write to the recipient with a fitting tone." : "Take a position and engage with your classmates."}
        action={
          <div className="flex flex-wrap items-center gap-3">
            <TimerDisplay
              remainingSeconds={timer.remaining_seconds}
              expired={timer.expired}
              enabled={timerEnabled}
              limitSeconds={limitSeconds}
            />
            <button
              type="button"
              onClick={() => router.push("/prompt")}
              className="btn-ghost !py-1.5"
            >
              ← Back to prompt
            </button>
          </div>
        }
      />

      {restoredNotice && (
        <Alert kind="info">
          {restoredNotice}{" "}
          <button type="button" className="underline font-semibold" onClick={() => setRestoredNotice(null)}>
            Dismiss
          </button>
        </Alert>
      )}

      {showTimeUp && (
        <div role="alert" className="rounded-xl border border-red-400 bg-red-50 px-4 py-3 text-sm font-semibold text-red-950 dark:border-red-700 dark:bg-red-950 dark:text-red-100">
          Time is up. You can keep writing or submit.
        </div>
      )}

      {aiConfig && aiConfig.grading_engine === "builtin" && (
        <Alert kind="info">
          <span className="font-semibold">Built-in practice rater is active.</span> Submitting returns an instant,
          rule-based practice estimate — no API key needed. For fuller AI feedback, add{" "}
          <code className="font-semibold">LLM_API_KEY</code> and{" "}
          <code className="font-semibold">GRADING_MODEL</code> to <code className="font-semibold">.env.local</code> and restart
          the dev server.
        </Alert>
      )}

      {error && <Alert kind="error">{error}</Alert>}

      <div className="grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: prompt reference */}
        <div className="space-y-3">
          {isEmail ? (
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TaskBadge type="email" />
                <span className="muted text-xs">{formatClock(limitSeconds)} time limit</span>
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide muted">Scenario</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-900 dark:text-white">
                  {prompt.situation}
                </p>
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide muted">Recipient</h2>
                <p className="mt-1 font-semibold text-slate-900 dark:text-white">{prompt.recipient}</p>
              </div>
              <fieldset>
                <legend className="text-xs font-bold uppercase tracking-wide muted">
                  Self-check: 3 instructions
                </legend>
                <ul className="mt-2 space-y-2">
                  {prompt.instructions.map((instruction, i) => (
                    <li key={i}>
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-2.5 text-sm dark:border-slate-700">
                        <input
                          type="checkbox"
                          checked={checkedInstructions[i] ?? false}
                          onChange={(e) => {
                            const next = [...checkedInstructions];
                            next[i] = e.target.checked;
                            setCheckedInstructions(next);
                          }}
                          className="mt-0.5 h-4 w-4 rounded border-slate-400"
                        />
                        <span className="text-slate-900 dark:text-white">{instruction}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
              <p className="muted text-xs">Practice guidance: aim for about 100–150 words (not an official limit).</p>
            </div>
          ) : (
            <div className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <TaskBadge type="discussion" />
                <span className="muted text-xs">{formatClock(limitSeconds)} time limit</span>
              </div>
              <details open>
                <summary className="cursor-pointer text-sm font-semibold text-slate-900 dark:text-white">
                  Professor &amp; classmate posts <span className="muted font-normal md:hidden">(tap to collapse)</span>
                </summary>
                <div className="mt-3 space-y-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide muted">{prompt.course} · Professor</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-900 dark:text-white">
                      {prompt.professor_post}
                    </p>
                  </div>
                  {prompt.student_posts.map((student, i) => (
                    <div key={i} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/70">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">{student.name}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                        {student.post}
                      </p>
                    </div>
                  ))}
                </div>
              </details>
              <div>
                <div className="flex justify-between text-xs muted">
                  <span>{wordCount} / {DISCUSSION_MIN_WORDS} words minimum</span>
                  <span>120–150 is a useful target</span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full ${wordCount >= DISCUSSION_MIN_WORDS ? "bg-emerald-600" : "bg-blue-600"}`}
                    style={{ width: `${discussionProgress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="card flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-900 dark:text-white">
              <input
                type="checkbox"
                checked={!timerEnabled}
                onChange={(e) => {
                  const enabled = !e.target.checked;
                  setTimerEnabled(enabled);
                  if (enabled && startedAt == null) setStartedAt(Date.now());
                }}
                className="h-4 w-4 rounded border-slate-400"
              />
              Practice without timer
            </label>
            {!startedAt && timerEnabled && (
              <button type="button" onClick={() => setStartedAt(Date.now())} className="btn-secondary !py-1.5">
                Start timer
              </button>
            )}
          </div>
        </div>

        {/* Right: writing area */}
        <div className="card flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="writing-textarea" className="text-sm font-bold text-slate-900 dark:text-white">
              Your response
            </label>
            <span className="text-sm font-semibold tabular-nums muted">
              {wordCount} words {wordCount > MAX_RESPONSE_WORDS && <span className="text-red-700 dark:text-red-400">(over limit)</span>}
            </span>
          </div>
          <textarea
            id="writing-textarea"
            value={response}
            onChange={(e) => {
              setResponse(e.target.value);
              if (timerEnabled && startedAt == null && e.target.value.length > 0) {
                setStartedAt(Date.now());
              }
            }}
            placeholder={isEmail ? "Dear ..." : "I believe ..."}
            rows={16}
            spellCheck
            aria-describedby="word-guidance"
            className="input min-h-[380px] resize-y font-serif text-base leading-relaxed"
          />
          <p id="word-guidance" className="muted text-xs">
            {isEmail
              ? "Aim for about 100–150 words. Drafts autosave every 5 seconds."
              : "Write at least 100 words and respond to a classmate's point. Drafts autosave every 5 seconds."}
          </p>

          {confirmShort && (
            <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
              <p className="font-semibold">Under 100 words. Submit anyway?</p>
              <p className="mt-1 text-xs">Discussion responses under 100 words are capped at 3/5.</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={() => { setConfirmShort(false); void submit(); }} className="btn-danger !py-1.5">
                  Submit anyway
                </button>
                <button type="button" onClick={() => setConfirmShort(false)} className="btn-secondary !py-1.5">
                  Keep writing
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 dark:border-slate-700">
            <span className="muted text-xs">
              {timer.expired && timerEnabled
                ? "Over time — submission is never blocked"
                : aiConfig?.grading_engine === "builtin"
                  ? "Submitting grades with the built-in practice rater (instant, offline)"
                  : "Submitting grades with the strongest available model"}
            </span>
            <button
              type="button"
              onClick={handleSubmitClick}
              disabled={submitting || wordCount === 0}
              className="btn-primary disabled:opacity-50"
            >
              {submitting ? "Grading your response…" : "Submit response"}
            </button>
          </div>
          {timer.remaining_seconds <= TIMER_AMBER_AT_SECONDS && timerEnabled && !timer.expired && (
            <p className="sr-only" aria-live="polite">Less than one minute remaining.</p>
          )}
        </div>
      </div>
    </div>
  );
}

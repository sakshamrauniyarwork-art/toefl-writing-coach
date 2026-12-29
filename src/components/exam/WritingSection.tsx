"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SECTION_SECONDS, WRITING_PART_SECONDS } from "@/lib/exam-blueprint";
import { scoreWriting, scrambleSentenceTokens } from "@/lib/exam-scoring";
import {
  advanceWritingPart,
  writingPartBudgetOverrun,
  writingPartElapsed,
  writingTaskTimesUsed,
  type WritingState,
} from "@/lib/exam-session";
import type { WritingPart } from "@/lib/exam-types";
import { gradeWritingResponse } from "@/lib/grade-client";
import { formatClock } from "@/lib/timer";
import { countWords } from "@/lib/words";
import { PromptCard } from "@/components/PromptCard";
import { Alert } from "@/components/ui";
import { useNow } from "./shared";
import type { ExamSectionProps } from "./types";

const PART_ORDER: readonly WritingPart[] = ["build", "email", "discussion"];

const PART_LABELS: Record<WritingPart, string> = {
  build: "Build a Sentence",
  email: "Write an Email",
  discussion: "Write for an Academic Discussion",
};

function partIndex(part: WritingPart): number {
  return PART_ORDER.indexOf(part);
}

export function WritingSection({
  form,
  session,
  update,
  startedAt,
  elapsedSeconds,
  expired,
  autoSubmit,
  onSubmit,
}: ExamSectionProps) {
  const writing = session.writing;
  const part = writing.part;
  const now = useNow(500);
  const buildItems = form.writing.build;

  const [confirmAdvance, setConfirmAdvance] = useState<"email" | "discussion" | null>(null);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const gradingRef = useRef(false);
  const submittedRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);

  const tokenBanks = useMemo(
    () => buildItems.map((item) => scrambleSentenceTokens(item, session.seed)),
    [buildItems, session.seed],
  );

  const partElapsed = writingPartElapsed(writing, part, now);
  const partBudget = WRITING_PART_SECONDS[part];
  const partRemaining = Math.max(0, partBudget - partElapsed);
  const partOverBudget = partElapsed >= partBudget;

  const buildAnswers = session.build_answers;
  const buildItemsAnswered = buildItems.filter((item) => {
    const selected = buildAnswers[item.id];
    return Array.isArray(selected) && selected.length === item.answer.length;
  }).length;
  const buildUnanswered = buildItems.length - buildItemsAnswered;
  const emailCount = countWords(writing.email_response);
  const discussionCount = countWords(writing.discussion_response);

  /* Auto-advance when a task's suggested time budget runs out (timed mode only). */
  useEffect(() => {
    if (session.untimed) return;
    const next = writingPartBudgetOverrun(session.writing, now, WRITING_PART_SECONDS);
    if (!next) return;
    const from = session.writing.part;
    const actualNow = Date.now();
    update((prev) => {
      const nextPart = writingPartBudgetOverrun(prev.writing, actualNow, WRITING_PART_SECONDS);
      if (!nextPart) return prev;
      return { ...prev, writing: advanceWritingPart(prev.writing, nextPart, actualNow) };
    });
    setConfirmAdvance(null);
    setConfirmingSubmit(false);
    setNotice(
      `Time for ${PART_LABELS[from]} is up. You have moved on to ${PART_LABELS[next]} and cannot return.`,
    );
    topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, session.untimed, session.writing]);

  /* Overall section timer expired: hand in whatever has been written. */
  useEffect(() => {
    if (!autoSubmit) return;
    void submitSection();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSubmit]);

  function setBuildAnswer(itemId: string, tokens: string[]) {
    update((prev) => ({
      ...prev,
      build_answers: { ...prev.build_answers, [itemId]: tokens },
    }));
  }

  function setEmailResponse(value: string) {
    update((prev) => ({ ...prev, writing: { ...prev.writing, email_response: value } }));
  }

  function setDiscussionResponse(value: string) {
    update((prev) => ({ ...prev, writing: { ...prev.writing, discussion_response: value } }));
  }

  function goToPart(to: WritingPart) {
    if (partIndex(to) <= partIndex(part)) return;
    const actualNow = Date.now();
    update((prev) => ({
      ...prev,
      writing: advanceWritingPart(prev.writing, to, actualNow),
    }));
    setConfirmAdvance(null);
    setNotice(null);
    setError(null);
    topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  function requestAdvance(to: "email" | "discussion") {
    if (to === "email" && buildUnanswered > 0 && confirmAdvance !== "email") {
      setConfirmAdvance("email");
      return;
    }
    if (to === "discussion" && writing.email_response.trim() === "" && confirmAdvance !== "discussion") {
      setConfirmAdvance("discussion");
      return;
    }
    goToPart(to);
  }

  async function submitSection() {
    if (submittedRef.current || gradingRef.current) return;
    gradingRef.current = true;
    setError(null);
    setGrading(true);
    setConfirmingSubmit(false);

    const w: WritingState = session.writing;
    const buildSnapshot = session.build_answers;
    const actualNow = Date.now();
    const liveElapsed = Math.max(0, Math.floor((actualNow - startedAt) / 1000));
    const taskTimes = writingTaskTimesUsed(w, actualNow);
    const sectionElapsed = session.untimed
      ? liveElapsed
      : Math.min(liveElapsed, SECTION_SECONDS.writing);

    try {
      const [emailResult, discussionResult] = await Promise.all([
        gradeWritingResponse(
          form.writing.email,
          w.email_response,
          taskTimes.email,
          WRITING_PART_SECONDS.email,
        ),
        gradeWritingResponse(
          form.writing.discussion,
          w.discussion_response,
          taskTimes.discussion,
          WRITING_PART_SECONDS.discussion,
        ),
      ]);

      const result = scoreWriting({
        build: form.writing.build,
        buildAnswers: buildSnapshot,
        email: {
          prompt: form.writing.email,
          response: w.email_response.trim(),
          feedback: emailResult.feedback,
          time_used_seconds: taskTimes.email,
          time_limit_seconds: WRITING_PART_SECONDS.email,
        },
        discussion: {
          prompt: form.writing.discussion,
          response: w.discussion_response.trim(),
          feedback: discussionResult.feedback,
          time_used_seconds: taskTimes.discussion,
          time_limit_seconds: WRITING_PART_SECONDS.discussion,
        },
        timeUsedSeconds: sectionElapsed,
      });
      submittedRef.current = true;
      onSubmit(result);
    } catch (err) {
      gradingRef.current = false;
      setGrading(false);
      setError(
        err instanceof Error && err.message
          ? err.message
          : "The grader is temporarily unavailable. Your writing is still saved — submit the Writing section again to retry.",
      );
    }
  }

  function requestSubmit() {
    if (grading || submittedRef.current) return;
    const hasBlank =
      buildUnanswered > 0 || writing.email_response.trim() === "" || writing.discussion_response.trim() === "";
    if (hasBlank && !confirmingSubmit) {
      setConfirmingSubmit(true);
      return;
    }
    void submitSection();
  }

  function renderBuild() {
    return (
      <div className="space-y-5">
        <section className="card space-y-2" aria-label="Build a Sentence directions">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Build a Sentence</h2>
          <p className="muted text-sm">
            Each item gives words and phrases in scrambled order. Click them in the order that
            forms one complete, grammatical sentence. Click a placed part to remove it. Each item
            is worth 1 point; spelling and punctuation travel with the parts.
          </p>
          <p className="muted text-xs">
            {buildItems.length} items · suggested time {formatClock(WRITING_PART_SECONDS.build)} ·
            {" "}
            {buildItemsAnswered} of {buildItems.length} items fully arranged
          </p>
        </section>

        <ol className="space-y-4">
          {buildItems.map((item, index) => {
            const bank = tokenBanks[index] ?? item.answer;
            const selected = buildAnswers[item.id] ?? [];
            const remaining = [...bank];
            for (const token of selected) {
              const at = remaining.indexOf(token);
              if (at !== -1) remaining.splice(at, 1);
            }
            const complete = selected.length === item.answer.length;
            return (
              <li key={item.id} className="card space-y-4" aria-label={`Sentence ${index + 1}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex flex-wrap items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-700 text-sm font-bold text-white dark:bg-blue-500">
                      {index + 1}
                    </span>
                    <span>Arrange one complete sentence</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {item.skill}
                    </span>
                    <span className="muted text-xs">
                      {selected.length} of {item.answer.length} parts placed
                    </span>
                  </div>
                </div>

                <div
                  className={`min-h-[64px] rounded-xl border-2 border-dashed p-3 transition ${
                    complete
                      ? "border-emerald-400 bg-emerald-50/60 dark:border-emerald-700 dark:bg-emerald-950/30"
                      : "border-slate-300 bg-slate-50/70 dark:border-slate-600 dark:bg-slate-800/40"
                  }`}
                  aria-label={`Your sentence for item ${index + 1}`}
                >
                  {selected.length === 0 ? (
                    <p className="muted py-2 text-sm">
                      Your sentence will appear here. Click the parts below in order.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selected.map((token, tokenIndex) => (
                        <button
                          key={`${token}-${tokenIndex}`}
                          type="button"
                          disabled={grading}
                          onClick={() =>
                            setBuildAnswer(
                              item.id,
                              selected.filter((_, i) => i !== tokenIndex),
                            )
                          }
                          title="Click to remove this part"
                          aria-label={`Remove part ${tokenIndex + 1}: ${token}`}
                          className="rounded-lg border border-blue-500 bg-blue-600 px-2.5 py-1.5 text-sm font-medium text-white shadow-sm transition hover:border-rose-500 hover:bg-rose-600 disabled:opacity-60"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="muted mb-2 text-xs font-bold uppercase tracking-wide">
                    Word bank {remaining.length === 0 ? "(all parts placed)" : `(${remaining.length} left)`}
                  </p>
                  {remaining.length === 0 ? (
                    <p className="muted text-sm">
                      Every part is placed. Click a part above to take it back if you want to
                      reorder.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {remaining.map((token, tokenIndex) => (
                        <button
                          key={`${token}-${tokenIndex}`}
                          type="button"
                          disabled={grading}
                          onClick={() => setBuildAnswer(item.id, [...selected, token])}
                          aria-label={`Add part: ${token}`}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 transition hover:border-blue-500 hover:bg-blue-50 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-blue-400 dark:hover:bg-blue-950/50"
                        >
                          {token}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {selected.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="muted text-xs">
                      {complete
                        ? "All parts placed. Check that the order makes one grammatical sentence."
                        : "Not all parts placed yet."}
                    </p>
                    <button
                      type="button"
                      className="btn-ghost !px-2.5 !py-1.5 text-xs"
                      disabled={grading}
                      onClick={() => setBuildAnswer(item.id, [])}
                    >
                      Clear item {index + 1}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <section className="card space-y-4" aria-label="Continue to Write an Email">
          {confirmAdvance === "email" && (
            <Alert kind="warn">
              You have not finished arranging <strong>{buildUnanswered}</strong> of{" "}
              {buildItems.length} Build a Sentence items. Unfinished items score 0 and you cannot
              return to Build a Sentence after continuing.
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Ready for Write an Email?
              </h2>
              <p className="muted text-sm">
                {buildItemsAnswered} of {buildItems.length} items fully arranged. The next task is
                Write an Email ({formatClock(WRITING_PART_SECONDS.email)} suggested).
              </p>
            </div>
            {confirmAdvance === "email" ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={() => setConfirmAdvance(null)}>
                  Stay on Build a Sentence
                </button>
                <button type="button" className="btn-primary" onClick={() => goToPart("email")}>
                  Continue anyway
                </button>
              </div>
            ) : (
              <button type="button" className="btn-primary" onClick={() => requestAdvance("email")}>
                Continue to Write an Email →
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  function renderEmail() {
    return (
      <div className="space-y-5">
        <PromptCard prompt={form.writing.email} />
        <section className="card space-y-3" aria-label="Email response">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="exam-email-response" className="text-lg font-bold text-slate-900 dark:text-white">
              Your email
            </label>
            <span className="muted text-sm">
              {emailCount} words · aim for about 100–150
            </span>
          </div>
          <textarea
            id="exam-email-response"
            value={writing.email_response}
            onChange={(e) => setEmailResponse(e.target.value)}
            disabled={grading}
            rows={14}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="sentences"
            placeholder="Write your email here, covering all three instructions..."
            className="input min-h-[280px] font-reading text-base leading-relaxed"
          />
          <p className="muted text-xs">
            Cover every instruction in the prompt. Greet the recipient and sign off politely. Your
            email is graded on the 0–5 practice rubric after you submit the section.
          </p>
        </section>
        <section className="card space-y-4" aria-label="Continue to Academic Discussion">
          {confirmAdvance === "discussion" && (
            <Alert kind="warn">
              Your email is still blank. A blank email receives <strong>0</strong> on the writing
              task, and you cannot return to it after continuing.
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Ready for Write for an Academic Discussion?
              </h2>
              <p className="muted text-sm">
                The last task is Write for an Academic Discussion (
                {formatClock(WRITING_PART_SECONDS.discussion)} suggested). You cannot return to the
                email after continuing.
              </p>
            </div>
            {confirmAdvance === "discussion" ? (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary" onClick={() => setConfirmAdvance(null)}>
                  Stay on the email
                </button>
                <button type="button" className="btn-primary" onClick={() => goToPart("discussion")}>
                  Continue anyway
                </button>
              </div>
            ) : (
              <button type="button" className="btn-primary" onClick={() => requestAdvance("discussion")}>
                Continue to Academic Discussion →
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  function renderDiscussion() {
    return (
      <div className="space-y-5">
        <PromptCard prompt={form.writing.discussion} />
        <section className="card space-y-3" aria-label="Academic Discussion response">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="exam-discussion-response"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Your post
            </label>
            <span
              className={`text-sm ${
                discussionCount >= 100 ? "text-emerald-700 dark:text-emerald-300" : "muted"
              }`}
            >
              {discussionCount} words · at least 100 required (aim for 120–150)
            </span>
          </div>
          <textarea
            id="exam-discussion-response"
            value={writing.discussion_response}
            onChange={(e) => setDiscussionResponse(e.target.value)}
            disabled={grading}
            rows={14}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="sentences"
            placeholder="Write your academic discussion post here..."
            className="input min-h-[280px] font-reading text-base leading-relaxed"
          />
          <p className="muted text-xs">
            State and support your opinion, respond to your classmates&apos; points, and use an
            academic tone. Your post is graded on the 0–5 practice rubric after you submit.
          </p>
        </section>

        <section className="card space-y-4" aria-label="Submit Writing section">
          {confirmingSubmit && (
            <Alert kind="warn">
              Before submitting, note:{" "}
              {[
                buildUnanswered > 0
                  ? `${buildUnanswered} Build a Sentence item${buildUnanswered === 1 ? "" : "s"} not fully arranged`
                  : null,
                writing.email_response.trim() === "" ? "the email is blank (scores 0)" : null,
                writing.discussion_response.trim() === "" ? "the discussion post is blank (scores 0)" : null,
              ]
                .filter(Boolean)
                .join("; ")}
              . You cannot return to any Writing task after submitting.
            </Alert>
          )}
          {error && (
            <Alert kind="error">
              {error}
            </Alert>
          )}
          {expired && !grading && (
            <Alert kind="warn">Section time is up. Submitting your Writing section now.</Alert>
          )}
          {grading && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-100"
            >
              <span
                aria-hidden="true"
                className="inline-block h-5 w-5 flex-none animate-spin rounded-full border-2 border-blue-300 border-t-blue-700 dark:border-blue-700 dark:border-t-blue-200"
              />
              <span>
                Grading your Email and Academic Discussion… The built-in practice rater is instant;
                an AI grader configured on the server can take several seconds.
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Submit the Writing section
              </h2>
              <p className="muted text-sm">
                {buildItemsAnswered} of {buildItems.length} Build a Sentence items arranged ·{" "}
                {emailCount} email words · {discussionCount} discussion words. After submitting you
                cannot change your answers, and the exam moves on to Speaking (or your report).
              </p>
            </div>
            {confirmingSubmit ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={grading}
                  onClick={() => setConfirmingSubmit(false)}
                >
                  Keep working
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={grading}
                  onClick={() => void submitSection()}
                >
                  Submit Writing anyway
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn-primary"
                disabled={grading}
                onClick={requestSubmit}
              >
                {grading ? "Grading…" : "Submit Writing"}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5" ref={topRef}>
      <section className="card space-y-4" aria-label="Writing tasks and task timer">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ol className="flex flex-wrap items-center gap-2 text-sm">
            {PART_ORDER.map((p, index) => {
              const currentPart = p === part;
              const passed = partIndex(p) < partIndex(part);
              return (
                <li
                  key={p}
                  aria-current={currentPart ? "step" : undefined}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 font-semibold ${
                    currentPart
                      ? "border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-500"
                      : passed
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
                        : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  <span>{passed ? "✓" : index + 1}</span>
                  <span>{PART_LABELS[p]}</span>
                </li>
              );
            })}
          </ol>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Suggested task budget
            </p>
            {session.untimed ? (
              <p className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                {formatClock(partElapsed)} elapsed
              </p>
            ) : (
              <p
                className={`font-mono text-lg font-bold tabular-nums ${
                  partRemaining <= 60
                    ? "text-rose-700 dark:text-rose-300"
                    : partRemaining <= 120
                      ? "text-amber-700 dark:text-amber-300"
                      : "text-slate-900 dark:text-white"
                }`}
              >
                {formatClock(partRemaining)} left
              </p>
            )}
            <p className="muted text-xs">
              {PART_LABELS[part]} · {formatClock(partBudget)} suggested
            </p>
          </div>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          role="progressbar"
          aria-label={`${PART_LABELS[part]} suggested time used`}
          aria-valuemin={0}
          aria-valuemax={partBudget}
          aria-valuenow={Math.min(partBudget, partElapsed)}
        >
          <div
            className={`h-full rounded-full transition-all ${
              partOverBudget
                ? "bg-rose-600"
                : partRemaining <= 60
                  ? "bg-amber-500"
                  : "bg-blue-600"
            }`}
            style={{ width: `${Math.min(100, (partElapsed / partBudget) * 100)}%` }}
          />
        </div>
        <p className="muted text-xs">
          {session.untimed
            ? "Untimed mode: tasks do not advance automatically and the Writing section does not auto-submit. Overall elapsed time is shown in the header."
            : "The overall 23:00 Writing timer is shown in the header. When a task's suggested budget runs out, the exam moves forward automatically; when the overall timer runs out, the section is submitted and graded."}{" "}
          Time used for this section so far: {formatClock(elapsedSeconds)}.
        </p>
      </section>

      {notice && <Alert kind="warn">{notice}</Alert>}

      {part === "build" && renderBuild()}
      {part === "email" && renderEmail()}
      {part === "discussion" && renderDiscussion()}
    </div>
  );
}

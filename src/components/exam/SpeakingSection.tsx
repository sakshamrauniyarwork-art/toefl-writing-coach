"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SPEAKING_TIMING } from "@/lib/exam-blueprint";
import { interviewKey, repeatKey, scoreSpeakingFromAnswers } from "@/lib/exam-scoring";
import type { SpeakingAnswerState } from "@/lib/exam-types";
import type { ExamForm } from "@/lib/exam-form";
import type { InterviewQuestion, ListenRepeatItem } from "@/lib/speaking-bank";
import { useNarration, type NarrationLine } from "@/hooks/useNarration";
import { useSpeakingCapture } from "@/hooks/useRecorder";
import { formatClock } from "@/lib/timer";
import { Alert } from "@/components/ui";
import { useNow } from "./shared";
import type { ExamSectionProps } from "./types";

type SpeakingPhase = "prompt" | "prep" | "response" | "review";

interface SpeakingStep {
  key: string;
  task_type: "listen_repeat" | "interview";
  label: string;
  repeat?: ListenRepeatItem;
  question?: InterviewQuestion;
  questionIndex?: number;
}

function speakingSteps(form: ExamForm): SpeakingStep[] {
  const repeats: SpeakingStep[] = form.speaking.listen_repeat.map((item, index) => ({
    key: repeatKey(item),
    task_type: "listen_repeat",
    label: `Listen and Repeat ${index + 1}`,
    repeat: item,
  }));
  const interview = form.speaking.interview;
  const questions: SpeakingStep[] = interview.questions.map((question, index) => ({
    key: interviewKey(question),
    task_type: "interview",
    label: `Take an Interview — Question ${index + 1}`,
    question,
    questionIndex: index,
  }));
  return [...repeats, ...questions];
}

export function SpeakingSection({
  form,
  session,
  update,
  startedAt,
  elapsedSeconds,
  expired,
  onSubmit,
}: ExamSectionProps) {
  const steps = useMemo(() => speakingSteps(form), [form]);
  const now = useNow(250);
  const narration = useNarration();
  const capture = useSpeakingCapture();

  const [answers, setAnswers] = useState<Record<string, SpeakingAnswerState>>(() => ({
    ...session.speaking_answers,
  }));
  const [index, setIndex] = useState(() => {
    const first = steps.findIndex(
      (s) => !((session.speaking_answers[s.key]?.transcript ?? "").trim()),
    );
    return first === -1 ? steps.length : first;
  });

  const [phase, setPhaseState] = useState<SpeakingPhase>("prompt");
  const phaseRef = useRef<SpeakingPhase>("prompt");
  const [draftTranscript, setDraftTranscript] = useState("");
  const [promptFallback, setPromptFallback] = useState(false);
  const [prepStartedAt, setPrepStartedAt] = useState<number | null>(null);
  const [responseStartedAt, setResponseStartedAt] = useState<number | null>(null);
  const [responseDuration, setResponseDuration] = useState(0);
  const [micPermission, setMicPermission] = useState<"unknown" | "granted" | "denied">("unknown");
  const submittedRef = useRef(false);

  const current = index < steps.length ? steps[index] : undefined;
  const isInterview = current?.task_type === "interview";
  const responseLimit = isInterview
    ? SPEAKING_TIMING.interview_response_seconds
    : SPEAKING_TIMING.listen_repeat_response_seconds;
  const prepLimit = SPEAKING_TIMING.interview_prep_seconds;

  function setPhase(next: SpeakingPhase) {
    phaseRef.current = next;
    setPhaseState(next);
  }

  /* Ask for microphone access as soon as the section opens, so the permission
     prompt does not eat into the first response window. */
  useEffect(() => {
    let cancelled = false;
    const mediaDevices = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!mediaDevices?.getUserMedia) {
      setMicPermission("denied");
      return;
    }
    mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        stream.getTracks().forEach((track) => track.stop());
        if (!cancelled) setMicPermission("granted");
      })
      .catch(() => {
        if (!cancelled) setMicPermission("denied");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* Reset local item state whenever the item changes (and clean up on unmount). */
  useEffect(() => {
    narration.cancel();
    capture.reset();
    phaseRef.current = "prompt";
    setPhaseState("prompt");
    setDraftTranscript("");
    setPromptFallback(false);
    setPrepStartedAt(null);
    setResponseStartedAt(null);
    setResponseDuration(0);
    return () => {
      narration.cancel();
      capture.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  /* Auto-play the prompt when the item opens and audio is available. */
  useEffect(() => {
    if (!current || phase !== "prompt" || promptFallback) return;
    if (narration.supported !== true) return;

    const lines: NarrationLine[] =
      current.task_type === "listen_repeat" && current.repeat
        ? [{ speaker: "Speaker", text: current.repeat.text }]
        : [
            ...(current.questionIndex === 0
              ? [{ speaker: "Interviewer", text: form.speaking.interview.scenario }]
              : []),
            { speaker: "Interviewer", text: current.question?.question ?? "" },
          ];

    let active = true;
    const ok = narration.speak(lines, {
      onDone: () => {
        if (!active || phaseRef.current !== "prompt") return;
        if (current.task_type === "listen_repeat") beginResponse();
        else beginPrep();
      },
      onError: () => {
        if (!active || phaseRef.current !== "prompt") return;
        setPromptFallback(true);
      },
    });
    if (!ok) setPromptFallback(true);
    return () => {
      active = false;
      narration.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, phase, promptFallback, narration.supported]);

  /* Interview preparation countdown → response window. */
  useEffect(() => {
    if (session.untimed) return;
    if (!current || phase !== "prep" || prepStartedAt == null) return;
    const elapsed = Math.floor((now - prepStartedAt) / 1000);
    if (elapsed >= prepLimit) beginResponse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, phase, prepStartedAt, session.untimed, prepLimit]);

  /* Response countdown → review. */
  useEffect(() => {
    if (session.untimed) return;
    if (!current || phase !== "response" || responseStartedAt == null) return;
    const elapsed = Math.floor((now - responseStartedAt) / 1000);
    if (elapsed >= responseLimit) finishResponse(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, phase, responseStartedAt, session.untimed, responseLimit]);

  function beginPrep() {
    if (phaseRef.current !== "prompt") return;
    setPhase("prep");
    setPrepStartedAt(Date.now());
  }

  function beginResponse() {
    if (phaseRef.current === "response" || phaseRef.current === "review") return;
    narration.cancel();
    setPhase("response");
    setResponseStartedAt(Date.now());
    setResponseDuration(0);
    setDraftTranscript("");
    capture.reset();
    void capture.start({
      onTranscript: (text) => {
        if (phaseRef.current === "response") setDraftTranscript(text);
      },
    });
  }

  function finishResponse(auto: boolean) {
    if (phaseRef.current !== "response") return;
    const started = responseStartedAt;
    const limit =
      current?.task_type === "interview"
        ? SPEAKING_TIMING.interview_response_seconds
        : SPEAKING_TIMING.listen_repeat_response_seconds;
    const actual = started == null ? 0 : Math.round((Date.now() - started) / 1000);
    const duration = auto
      ? limit
      : session.untimed
        ? Math.max(1, actual)
        : Math.max(1, Math.min(limit, actual || 1));
    capture.stop();
    setResponseDuration(duration);
    setPhase("review");
  }

  function finishSection(finalAnswers: Record<string, SpeakingAnswerState>) {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const sectionElapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
    const { result } = scoreSpeakingFromAnswers(
      form.speaking.listen_repeat,
      form.speaking.interview,
      finalAnswers,
      sectionElapsed,
    );
    onSubmit(result);
  }

  function saveCurrent() {
    if (!current || submittedRef.current) return;
    const transcript = draftTranscript.trim();
    const nextAnswers = { ...answers };
    if (transcript) {
      nextAnswers[current.key] = {
        transcript,
        duration_seconds: Math.max(1, responseDuration),
      };
    } else {
      delete nextAnswers[current.key];
    }
    setAnswers(nextAnswers);
    update((prev) => {
      const nextSpeaking = { ...prev.speaking_answers };
      if (transcript) {
        nextSpeaking[current.key] = {
          transcript,
          duration_seconds: Math.max(1, responseDuration),
        };
      } else {
        delete nextSpeaking[current.key];
      }
      return { ...prev, speaking_answers: nextSpeaking };
    });
    narration.cancel();
    capture.stop();
    if (index + 1 >= steps.length) {
      finishSection(nextAnswers);
    } else {
      setIndex(index + 1);
    }
  }

  function skipCurrent() {
    if (!current || submittedRef.current) return;
    narration.cancel();
    capture.stop();
    if (index + 1 >= steps.length) {
      finishSection(answers);
    } else {
      setIndex(index + 1);
    }
  }

  /* ---------------- Finished panel (all items already answered) ------------ */
  if (!current) {
    return (
      <div className="space-y-5">
        <section className="card space-y-4" aria-label="Submit Speaking section">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Speaking answers are complete
          </h2>
          <p className="muted text-sm">
            All {steps.length} items have a saved transcript or were skipped. Submit the Speaking
            section to score your transcripts and finish the exam.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="muted text-sm">
              Time in section: {formatClock(elapsedSeconds)}
              {session.untimed ? " · untimed practice" : " · countdowns were per item"}
            </span>
            <button
              type="button"
              className="btn-primary"
              onClick={() => finishSection(answers)}
            >
              Submit Speaking section
            </button>
          </div>
        </section>
      </div>
    );
  }

  /* ---------------- Derived timer values ---------------- */
  const prepElapsed =
    phase === "prep" && prepStartedAt != null
      ? Math.max(0, Math.floor((now - prepStartedAt) / 1000))
      : 0;
  const prepRemaining = session.untimed ? null : Math.max(0, prepLimit - prepElapsed);

  const responseElapsed =
    phase === "response" && responseStartedAt != null
      ? Math.max(0, Math.floor((now - responseStartedAt) / 1000))
      : 0;
  const responseRemaining = session.untimed ? null : Math.max(0, responseLimit - responseElapsed);

  const savedCount = steps.filter((s) => (answers[s.key]?.transcript ?? "").trim() !== "").length;
  const answeredThisItem = (answers[current.key]?.transcript ?? "").trim() !== "";
  const showPromptText =
    promptFallback ||
    narration.supported === false ||
    session.mode === "section" ||
    phase === "review";

  const transcript = draftTranscript;
  const wordCount = transcript.trim() ? transcript.trim().split(/\s+/).length : 0;
  const isLast = index + 1 >= steps.length;

  function renderPromptText() {
    if (current!.task_type === "listen_repeat" && current!.repeat) {
      return (
        <blockquote className="rounded-xl border-l-4 border-blue-600 bg-blue-50/70 px-4 py-3 font-reading text-lg font-medium leading-relaxed text-slate-900 dark:border-blue-400 dark:bg-blue-950/40 dark:text-white">
          “{current!.repeat.text}”
        </blockquote>
      );
    }
    return (
      <div className="space-y-2">
        <p className="muted text-sm">
          <strong className="text-slate-900 dark:text-slate-100">
            Interviewer ({form.speaking.interview.role}):
          </strong>{" "}
          {current!.question?.question}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Progress + section notes */}
      <section className="card space-y-4" aria-label="Speaking progress">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {current.label}
            </h2>
            <p className="muted text-sm">
              Item {index + 1} of {steps.length} · {savedCount} answered ·{" "}
              {session.untimed ? "Untimed practice (no countdowns)" : "Per-item countdowns"}
            </p>
          </div>
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {formatClock(elapsedSeconds)} in section
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" aria-label="Speaking item progress">
          {steps.map((step, i) => {
            const saved = (answers[step.key]?.transcript ?? "").trim() !== "";
            const active = i === index;
            return (
              <span
                key={step.key}
                title={`${step.label}${saved ? " (answered)" : active ? " (current)" : ""}`}
                className={`flex h-7 min-w-7 items-center justify-center rounded-lg border px-1.5 text-xs font-semibold ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-500"
                    : saved
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
                      : "border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
                }`}
              >
                {step.task_type === "listen_repeat" ? `R${i + 1}` : `I${i + 1 - form.speaking.listen_repeat.length}`}
              </span>
            );
          })}
        </div>

        <ul className="muted grid gap-1.5 text-xs sm:grid-cols-2">
          <li>
            Audio prompt: {narration.supported === false ? "unavailable — text fallback shown" : "browser speech"}
            {" · "}Microphone:{" "}
            {micPermission === "granted"
              ? "ready"
              : micPermission === "denied"
                ? "blocked — type answers instead"
                : "requesting access…"}
          </li>
          <li>
            Only transcripts and timing are scored. Audio stays in your browser and is never
            stored or uploaded; pronunciation is not assessed.
          </li>
        </ul>

        {session.mode === "full" && (
          <p className="muted text-xs">
            Exam mode: the prompt audio plays once per item. You answer within the countdown, then
            check the transcript before moving on. There is no going back to an earlier item.
          </p>
        )}
        {expired && (
          <Alert kind="warn">
            The suggested 8 minutes for Speaking are up. Finish your current answer and submit the
            section — Speaking does not auto-submit, so your transcript is not lost.
          </Alert>
        )}
      </section>

      {/* ============================ PROMPT ============================ */}
      {phase === "prompt" && (
        <section className="card space-y-4" aria-label={`Prompt for ${current.label}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200">
              {current.task_type === "listen_repeat" ? "Listen and Repeat" : "Take an Interview"}
            </span>
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Step 1 · Prompt
            </span>
          </div>

          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {current.task_type === "listen_repeat"
              ? "Listen to the sentence, then repeat it aloud."
              : current.questionIndex === 0
                ? "Listen to the scenario and first question."
                : "Listen to the interviewer's next question."}
          </h3>

          {isInterview && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
              <p className="muted text-xs font-bold uppercase tracking-wide">
                Scenario · {form.speaking.interview.title}
              </p>
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                {form.speaking.interview.scenario}
              </p>
              <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-white">
                <span className="font-bold">Question {current.questionIndex! + 1}:</span>{" "}
                {current.question?.question}
              </p>
            </div>
          )}

          {showPromptText ? (
            <div className="space-y-3">
              {current.task_type === "listen_repeat" && renderPromptText()}
              {(promptFallback || narration.supported === false) && (
                <Alert kind="warn">
                  {narration.supported === false
                    ? "Audio playback is unavailable in this browser, so the prompt is shown as text."
                    : "Audio could not be played, so the prompt is shown as text."}{" "}
                  In the real test this prompt is spoken once. Continue below when you are ready.
                </Alert>
              )}
              {session.mode === "section" && !promptFallback && narration.supported !== false && (
                <p className="muted text-xs">
                  Section practice: the prompt text and transcript are visible.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    current.task_type === "listen_repeat" ? beginResponse() : beginPrep()
                  }
                >
                  {current.task_type === "listen_repeat"
                    ? session.untimed
                      ? "Start speaking when ready →"
                      : `Start ${responseLimit}-second response →`
                    : session.untimed
                      ? "Review the question, then start →"
                      : `Start ${prepLimit}-second preparation →`}
                </button>
                <button type="button" className="btn-secondary" onClick={skipCurrent}>
                  Skip this item
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
                <span
                  aria-hidden="true"
                  className={`flex h-10 w-10 flex-none items-center justify-center rounded-full text-lg ${
                    narration.speaking
                      ? "animate-pulse bg-blue-600 text-white"
                      : "bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  ♪
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 dark:text-white" role="status">
                    {narration.supported === null
                      ? "Preparing prompt audio…"
                      : narration.speaking
                        ? current.task_type === "listen_repeat"
                          ? "Playing the sentence now. Listen carefully…"
                          : "Playing the interview prompt…"
                        : "Starting prompt audio…"}
                  </p>
                  <p className="muted text-xs">
                    The prompt audio plays once. The next step starts automatically when it ends.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    narration.cancel();
                    setPromptFallback(true);
                  }}
                >
                  Audio trouble? Show the prompt text instead
                </button>
                <button type="button" className="btn-ghost" onClick={skipCurrent}>
                  Skip this item
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ============================ PREP ============================ */}
      {phase === "prep" && (
        <section className="card space-y-4" aria-label={`Preparation for ${current.label}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100">
              Preparation
            </span>
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Step 2 · Prepare
            </span>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                {session.untimed
                  ? "Take as long as you need to plan your answer."
                  : `You have ${prepLimit} seconds to prepare.`}
              </h3>
              <p className="muted mt-1 text-sm">
                Then you will answer aloud for about {responseLimit} seconds. Plan: answer the
                question directly in your first sentence, give one reason, and add one specific
                example.
              </p>
            </div>
            <p
              className={`font-mono text-3xl font-extrabold tabular-nums ${
                prepRemaining === null
                  ? "text-slate-700 dark:text-slate-200"
                  : prepRemaining <= 3
                    ? "text-rose-700 dark:text-rose-300"
                    : "text-amber-700 dark:text-amber-300"
              }`}
              aria-label={
                prepRemaining === null
                  ? "Untimed preparation"
                  : `${prepRemaining} seconds of preparation remaining`
              }
            >
              {prepRemaining === null ? formatClock(prepElapsed) : formatClock(prepRemaining)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
            <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-white">
              <span className="font-bold">Question {current.questionIndex! + 1}:</span>{" "}
              {current.question?.question}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={beginResponse}>
              {session.untimed ? "Start answering →" : "I'm ready — start answering now →"}
            </button>
            <button type="button" className="btn-secondary" onClick={skipCurrent}>
              Skip this item
            </button>
          </div>
        </section>
      )}

      {/* ============================ RESPONSE ============================ */}
      {phase === "response" && (
        <section className="card space-y-4" aria-label={`Respond aloud for ${current.label}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
              Response time
            </span>
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Step 3 · Answer aloud
            </span>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                {current.task_type === "listen_repeat"
                  ? "Repeat the sentence now."
                  : "Answer the interviewer's question now."}
              </h3>
              <p className="muted mt-1 text-sm">
                {session.untimed
                  ? "Untimed practice: there is no countdown. Click “Stop & review” when you finish speaking."
                  : `Speak clearly into your microphone. Your answer stops automatically when the countdown reaches zero.`}
              </p>
            </div>
            <div className="text-right">
              <p
                className={`font-mono text-4xl font-extrabold tabular-nums ${
                  responseRemaining === null
                    ? "text-slate-700 dark:text-slate-200"
                    : responseRemaining <= 5
                      ? "text-rose-700 dark:text-rose-300"
                      : responseRemaining <= 10
                        ? "text-amber-700 dark:text-amber-300"
                        : "text-slate-900 dark:text-white"
                }`}
                aria-live="polite"
                aria-label={
                  responseRemaining === null
                    ? "Untimed response"
                    : `${responseRemaining} seconds remaining to respond`
                }
              >
                {responseRemaining === null ? formatClock(responseElapsed) : formatClock(responseRemaining)}
              </p>
              <p className="muted text-xs">
                {responseRemaining === null ? "elapsed (untimed)" : "remaining"}
              </p>
            </div>
          </div>

          {responseRemaining !== null && (
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
              role="progressbar"
              aria-label="Response time used"
              aria-valuemin={0}
              aria-valuemax={responseLimit}
              aria-valuenow={Math.min(responseLimit, responseElapsed)}
            >
              <div
                className={`h-full rounded-full transition-all ${
                  responseRemaining <= 5
                    ? "bg-rose-600"
                    : responseRemaining <= 10
                      ? "bg-amber-500"
                      : "bg-emerald-600"
                }`}
                style={{ width: `${Math.min(100, (responseElapsed / responseLimit) * 100)}%` }}
              />
            </div>
          )}

          {current.task_type === "listen_repeat" ? (
            showPromptText ? (
              renderPromptText()
            ) : (
              <p className="muted text-sm">
                Repeat the sentence you just heard, word for word and in one smooth phrase.
              </p>
            )
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-white">
                <span className="font-bold">Question {current.questionIndex! + 1}:</span>{" "}
                {current.question?.question}
              </p>
            </div>
          )}

          <div
            className={`flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm ${
              capture.recording
                ? "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100"
                : "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200"
            }`}
            role="status"
          >
            <span
              aria-hidden="true"
              className={`inline-block h-3 w-3 rounded-full ${
                capture.recording ? "animate-pulse bg-rose-600" : "bg-slate-400"
              }`}
            />
            {capture.recording
              ? "Recording — speak now. Your words appear in the transcript box as they are recognized."
              : "Starting the microphone and speech recognition… you can begin speaking; or type what you would say below."}
          </div>

          {capture.error && (
            <Alert kind="warn">
              {capture.error} You can type what you said in the transcript box below and it will be
              scored exactly like recognized speech.
            </Alert>
          )}

          <div>
            <label
              htmlFor="speaking-response-transcript"
              className="mb-1 block text-sm font-semibold text-slate-900 dark:text-white"
            >
              Transcript of your answer {capture.speechSupported ? "(editable)" : "(type what you said)"}
            </label>
            <textarea
              id="speaking-response-transcript"
              value={transcript}
              onChange={(e) => setDraftTranscript(e.target.value)}
              rows={5}
              spellCheck={false}
              autoCorrect="off"
              placeholder={
                capture.speechSupported
                  ? "Your recognized words will appear here. If nothing appears, type what you said."
                  : "Speech recognition is not available in this browser. Type what you said, or skip this item."
              }
              className="input min-h-[110px] font-reading text-base leading-relaxed"
            />
            <p className="muted mt-1 text-xs">
              {wordCount} word{wordCount === 1 ? "" : "s"} captured. You will be able to check and
              edit this transcript once the response window ends.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" onClick={() => finishResponse(false)}>
              Stop & review my answer →
            </button>
            <button type="button" className="btn-secondary" onClick={skipCurrent}>
              Skip this item
            </button>
            <span className="muted text-xs">
              {session.untimed
                ? "The section timer is not forcing you to stop."
                : "If you stop early, the remaining response time is not carried over."}
            </span>
          </div>
        </section>
      )}

      {/* ============================ REVIEW ============================ */}
      {phase === "review" && (
        <section className="card space-y-4" aria-label={`Review your transcript for ${current.label}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-100">
              Review transcript
            </span>
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Step 4 · Save &amp; continue
            </span>
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Response time {formatClock(responseDuration)}
            </span>
          </div>

          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {session.untimed
              ? "Check your transcript, then save and continue."
              : "The response window has ended. Check your transcript."}
          </h3>

          {current.task_type === "listen_repeat" && (
            <div className="space-y-1">
              <p className="muted text-xs font-bold uppercase tracking-wide">Target sentence</p>
              {renderPromptText()}
            </div>
          )}
          {isInterview && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
              <p className="text-base font-medium leading-relaxed text-slate-900 dark:text-white">
                <span className="font-bold">Question {current.questionIndex! + 1}:</span>{" "}
                {current.question?.question}
              </p>
            </div>
          )}

          <Alert kind="info">
            Fix any words the recognizer misheard or missed, or type your answer now if the
            microphone was unavailable. Do not add words you did not say — the practice rater
            scores this transcript as your spoken answer, including its length and detail, and
            cannot judge pronunciation.
          </Alert>

          {capture.error && (
            <Alert kind="warn">
              {capture.error} Type what you said above so the answer can be scored, or skip this
              item to leave it unscored.
            </Alert>
          )}

          {capture.audioUrl && (
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="muted mb-2 text-xs font-bold uppercase tracking-wide">
                Playback preview (not saved or uploaded)
              </p>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <audio controls src={capture.audioUrl} className="w-full" />
            </div>
          )}

          <div>
            <label
              htmlFor="speaking-review-transcript"
              className="mb-1 block text-sm font-semibold text-slate-900 dark:text-white"
            >
              Your answer transcript (editable)
            </label>
            <textarea
              id="speaking-review-transcript"
              value={transcript}
              onChange={(e) => setDraftTranscript(e.target.value)}
              rows={6}
              spellCheck={false}
              autoCorrect="off"
              placeholder="No speech was captured. Type what you said, or continue to leave this item unscored."
              className="input min-h-[130px] font-reading text-base leading-relaxed"
            />
            <p className="muted mt-1 text-xs">
              {wordCount} word{wordCount === 1 ? "" : "s"} in this transcript.
              {answeredThisItem ? " An earlier saved version exists and will be replaced if you save." : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-primary" onClick={saveCurrent}>
              {isLast
                ? transcript.trim()
                  ? "Save & submit Speaking section"
                  : "Submit section without this answer"
                : transcript.trim()
                  ? "Save & continue to next item →"
                  : "Continue without an answer →"}
            </button>
            {transcript.trim() !== "" && (
              <button type="button" className="btn-secondary" onClick={skipCurrent}>
                Discard &amp; skip item
              </button>
            )}
          </div>
          <p className="muted text-xs">
            {transcript.trim() === ""
              ? "An item with an empty transcript is recorded as unscored and left out of your raw score maximum, rather than counted as zero."
              : isLast
                ? "Saving submits the Speaking section and shows your full exam report."
                : "Once saved, this answer is final and the next item begins automatically."}
          </p>
        </section>
      )}
    </div>
  );
}

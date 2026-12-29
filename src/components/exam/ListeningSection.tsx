"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SECTION_SECONDS } from "@/lib/exam-blueprint";
import type { ExamForm } from "@/lib/exam-form";
import { scoreListening } from "@/lib/exam-scoring";
import type { ListeningLine, ListeningMcq } from "@/lib/listening-bank";
import { useNarration, type NarrationLine } from "@/hooks/useNarration";
import { Alert } from "@/components/ui";
import { QuestionOptions, StepPalette, optionLetter } from "./shared";
import type { ExamSectionProps } from "./types";

type ListeningStep =
  | { kind: "choose_response"; item: ExamForm["listening"]["choose_response"][number] }
  | { kind: "conversation"; set: ExamForm["listening"]["conversations"][number] }
  | { kind: "announcement"; set: ExamForm["listening"]["announcements"][number] }
  | { kind: "academic_talk"; set: ExamForm["listening"]["talks"][number] };

function listeningSteps(form: ExamForm): ListeningStep[] {
  return [
    ...form.listening.choose_response.map((item): ListeningStep => ({ kind: "choose_response", item })),
    ...form.listening.conversations.map((set): ListeningStep => ({ kind: "conversation", set })),
    ...form.listening.announcements.map((set): ListeningStep => ({ kind: "announcement", set })),
    ...form.listening.talks.map((set): ListeningStep => ({ kind: "academic_talk", set })),
  ];
}

function stepStimulusId(step: ListeningStep): string {
  return step.kind === "choose_response" ? step.item.id : step.set.id;
}

function stepQuestions(step: ListeningStep): ListeningMcq[] {
  if (step.kind === "choose_response") {
    return [
      {
        id: step.item.id,
        prompt: step.item.prompt,
        options: [...step.item.options],
        answer: step.item.answer,
        explanation: step.item.explanation,
        skill: "Choose the logical response",
      },
    ];
  }
  return step.set.questions;
}

function stepComplete(step: ListeningStep, played: Record<string, true>, answers: Record<string, number>): boolean {
  if (!played[stepStimulusId(step)]) return false;
  return stepQuestions(step).every((q) => answers[q.id] !== undefined);
}

function linesForStep(step: ListeningStep): NarrationLine[] {
  if (step.kind === "choose_response") {
    return [
      { text: step.item.prompt },
      ...step.item.options.map((option, index) => ({ text: `${optionLetter(index)}. ${option}` })),
    ];
  }
  if (step.kind === "conversation") {
    return step.set.lines.map((line: ListeningLine) => ({ speaker: line.speaker, text: line.text }));
  }
  if (step.kind === "announcement") {
    return [{ speaker: "Announcer", text: step.set.transcript }];
  }
  return [{ speaker: "Professor", text: step.set.transcript }];
}

function TranscriptView({ step }: { step: ListeningStep }) {
  if (step.kind === "choose_response") {
    return (
      <div className="space-y-2 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
        <p>
          <span className="muted mr-2 text-xs font-bold uppercase tracking-wide">Speaker</span>
          {step.item.prompt}
        </p>
        <ul className="space-y-1">
          {step.item.options.map((option, index) => (
            <li key={index}>
              <span className="font-semibold">{optionLetter(index)}.</span> {option}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (step.kind === "conversation") {
    return (
      <div className="space-y-2 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
        {step.set.lines.map((line, index) => (
          <p key={index}>
            <span className="font-semibold text-blue-800 dark:text-blue-300">{line.speaker}:</span>{" "}
            {line.text}
          </p>
        ))}
      </div>
    );
  }
  return (
    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-900 dark:text-slate-100">
      {step.set.transcript}
    </p>
  );
}

export function ListeningSection({
  form,
  session,
  update,
  elapsedSeconds,
  expired,
  autoSubmit,
  onSubmit,
}: ExamSectionProps) {
  const steps = useMemo(() => listeningSteps(form), [form]);
  const strict = session.mode === "full";
  const narration = useNarration();

  const crCount = form.listening.choose_response.length;
  const convCount = form.listening.conversations.length;
  const annCount = form.listening.announcements.length;
  const talkCount = form.listening.talks.length;

  const [step, setStep] = useState(() => {
    const firstIncomplete = steps.findIndex(
      (s) => !stepComplete(s, session.listening_played, session.listening_answers),
    );
    return firstIncomplete === -1 ? 0 : firstIncomplete;
  });
  const [confirming, setConfirming] = useState(false);
  const [audioUnavailable, setAudioUnavailable] = useState(false);
  const submittedRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
  const current = steps[step] ?? steps[0]!;
  const stimulusId = stepStimulusId(current);
  const played = session.listening_played[stimulusId] === true;
  const questions = stepQuestions(current);
  const answeredHere = questions.filter((q) => session.listening_answers[q.id] !== undefined).length;

  const totalItems = useMemo(() => steps.reduce((sum, s) => sum + stepQuestions(s).length, 0), [steps]);
  const answeredItems = steps.reduce((sum, s) => {
    return sum + stepQuestions(s).filter((q) => session.listening_answers[q.id] !== undefined).length;
  }, 0);
  const unanswered = totalItems - answeredItems;

  const elapsed = session.untimed
    ? Math.max(0, elapsedSeconds)
    : Math.min(Math.max(0, elapsedSeconds), SECTION_SECONDS.listening);

  // Stop any narration when leaving a stimulus or unmounting.
  useEffect(() => {
    return () => {
      narration.cancel();
    };
  }, [narration.cancel, step]);

  // No speech synthesis in this browser: mark the item played and reveal the
  // transcript instead, as documented in the section directions.
  useEffect(() => {
    if (narration.supported !== false) return;
    if (session.listening_played[stimulusId]) return;
    update((prev) =>
      prev.listening_played[stimulusId]
        ? prev
        : {
            ...prev,
            listening_played: { ...prev.listening_played, [stimulusId]: true },
          },
    );
  }, [narration.supported, session.listening_played, stimulusId, update]);

  useEffect(() => {
    if (!autoSubmit || submittedRef.current) return;
    submittedRef.current = true;
    onSubmit(scoreListening(form, session.listening_answers, elapsed));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSubmit]);

  function markPlayed(id: string) {
    update((prev) =>
      prev.listening_played[id]
        ? prev
        : { ...prev, listening_played: { ...prev.listening_played, [id]: true } },
    );
  }

  function setAnswer(questionId: string, index: number) {
    update((prev) => ({
      ...prev,
      listening_answers: { ...prev.listening_answers, [questionId]: index },
    }));
  }

  function handlePlay() {
    if (strict && played) return;
    if (narration.speaking) return;
    const ok = narration.speak(linesForStep(current), {
      onDone: () => markPlayed(stimulusId),
      onError: () => {
        setAudioUnavailable(true);
        markPlayed(stimulusId);
      },
    });
    if (!ok) {
      setAudioUnavailable(true);
      markPlayed(stimulusId);
    }
  }

  function goTo(nextIndex: number) {
    const clamped = Math.max(0, Math.min(steps.length - 1, nextIndex));
    narration.cancel();
    setStep(clamped);
    topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
  }

  function requestSubmit() {
    if (submittedRef.current) return;
    if (unanswered > 0 && !confirming) {
      setConfirming(true);
      topRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
      return;
    }
    submittedRef.current = true;
    onSubmit(scoreListening(form, session.listening_answers, elapsed));
  }

  const questionsVisible = !strict || played;
  const transcriptVisible = !strict || narration.supported === false || audioUnavailable;
  const audioNote =
    narration.supported === false || audioUnavailable
      ? "Audio playback is unavailable in this browser, so the transcript is shown instead and the item is marked as played. In the real test you would hear this once."
      : null;

  const kindLabel =
    current.kind === "choose_response"
      ? "Listen and Choose a Response"
      : current.kind === "conversation"
        ? "Listen to a Conversation"
        : current.kind === "announcement"
          ? "Listen to an Announcement"
          : "Listen to an Academic Talk";

  const heading =
    current.kind === "choose_response" ? current.item.context : current.set.title;

  const doneFlags = steps.map((s) =>
    stepComplete(s, session.listening_played, session.listening_answers),
  );

  return (
    <div className="space-y-5" ref={topRef}>
      <section className="card space-y-4" aria-label="Listening navigation">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Audio {step + 1} of {steps.length}: {kindLabel}
            </h2>
            <p className="muted text-sm">
              {answeredItems} of {totalItems} questions answered
              {unanswered > 0 ? ` · ${unanswered} unanswered` : " · all answered"}
            </p>
          </div>
          <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {strict ? "Exam mode · audio once per item" : "Section practice · replay & transcript allowed"}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Listen and Choose a Response (1–{crCount})
            </p>
            <StepPalette
              ariaLabel="Choose a response items"
              items={form.listening.choose_response.map((item, i) => ({
                key: item.id,
                label: String(i + 1),
                done: doneFlags[i] ?? false,
                current: step === i,
                title: `${item.context}: ${item.id}`,
              }))}
              current={step}
              onSelect={(i) => goTo(i)}
            />
          </div>
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Listen to a Conversation ({crCount + 1}–{crCount + convCount})
            </p>
            <StepPalette
              ariaLabel="Conversation audio"
              items={form.listening.conversations.map((set, i) => ({
                key: set.id,
                label: String(crCount + i + 1),
                done: doneFlags[crCount + i] ?? false,
                current: step === crCount + i,
                title: `${set.title} (${set.questions.length} questions)`,
              }))}
              current={step - crCount}
              onSelect={(i) => goTo(crCount + i)}
            />
          </div>
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Listen to an Announcement ({crCount + convCount + 1}–
              {crCount + convCount + annCount})
            </p>
            <StepPalette
              ariaLabel="Announcement audio"
              items={form.listening.announcements.map((set, i) => ({
                key: set.id,
                label: String(crCount + convCount + i + 1),
                done: doneFlags[crCount + convCount + i] ?? false,
                current: step === crCount + convCount + i,
                title: `${set.title} (${set.questions.length} questions)`,
              }))}
              current={step - crCount - convCount}
              onSelect={(i) => goTo(crCount + convCount + i)}
            />
          </div>
          <div>
            <p className="muted mb-1.5 text-xs font-bold uppercase tracking-wide">
              Listen to an Academic Talk ({crCount + convCount + annCount + 1}–
              {crCount + convCount + annCount + talkCount})
            </p>
            <StepPalette
              ariaLabel="Academic talk audio"
              items={form.listening.talks.map((set, i) => ({
                key: set.id,
                label: String(crCount + convCount + annCount + i + 1),
                done: doneFlags[crCount + convCount + annCount + i] ?? false,
                current: step === crCount + convCount + annCount + i,
                title: `${set.title} (${set.questions.length} questions)`,
              }))}
              current={step - crCount - convCount - annCount}
              onSelect={(i) => goTo(crCount + convCount + annCount + i)}
            />
          </div>
        </div>
      </section>

      <section className="card space-y-5" aria-label={`Audio item ${step + 1}: ${kindLabel}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200">
            {kindLabel}
          </span>
          {!strict && (
            <span className="chip bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
              Practice mode: replay + transcript
            </span>
          )}
          {played && (
            <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              Audio played
            </span>
          )}
        </div>

        <div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">{heading}</h3>
          <p className="muted mt-1 text-sm">
            {current.kind === "choose_response"
              ? "You will hear a short question or statement and three possible responses. Choose the best response."
              : current.kind === "conversation"
                ? "You will hear a conversation. Then answer the questions about it."
                : current.kind === "announcement"
                  ? "You will hear an announcement. Then answer the questions about it."
                  : "You will hear part of an academic talk. Then answer the questions about it."}
          </p>
        </div>

        {/* Audio player */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          {narration.supported !== false && (
            <button
              type="button"
              className="btn-primary"
              onClick={handlePlay}
              disabled={narration.speaking || (strict && played)}
            >
              {narration.speaking
                ? "Playing audio…"
                : strict && played
                  ? "Audio already played (one time only)"
                  : !strict && played
                    ? "Replay audio"
                    : "Play audio"}
            </button>
          )}
          {narration.speaking && (
            <span className="muted text-sm" role="status">
              Listen now. Questions appear when the audio finishes.
            </span>
          )}
          {!narration.speaking && strict && !played && (
            <span className="muted text-sm">
              {narration.supported === false
                ? "Audio is unavailable; the transcript will be shown instead."
                : "In exam mode this audio plays once. Questions and answer choices appear after it finishes."}
            </span>
          )}
          {!narration.speaking && strict && played && (
            <span className="muted text-sm">This audio cannot be replayed in exam mode.</span>
          )}
          {!narration.speaking && !strict && played && (
            <span className="muted text-sm">Replay as often as you like in section practice.</span>
          )}
        </div>

        {audioNote && <Alert kind="warn">{audioNote}</Alert>}

        {/* Transcript */}
        {transcriptVisible && (
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <h4 className="muted mb-2 text-xs font-bold uppercase tracking-wide">
              {strict ? "Transcript (shown because audio is unavailable)" : "Transcript"}
            </h4>
            <div aria-label="Audio transcript">
              <TranscriptView step={current} />
            </div>
            {current.kind === "conversation" && (
              <p className="muted mt-2 text-xs">
                Setting: {current.set.setting}. Speakers get different synthesized voices.
              </p>
            )}
            {current.kind === "announcement" && (
              <p className="muted mt-2 text-xs">Setting: {current.set.setting}.</p>
            )}
            {current.kind === "academic_talk" && (
              <p className="muted mt-2 text-xs">Discipline: {current.set.discipline}.</p>
            )}
          </div>
        )}

        {/* Questions */}
        {questionsVisible ? (
          <div className="space-y-5">
            <h4 className="text-sm font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
              Questions ({answeredHere} of {questions.length} answered)
            </h4>
            <ol className="space-y-5">
              {questions.map((q, i) => {
                const value = session.listening_answers[q.id];
                return (
                  <li key={q.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="mb-3 flex gap-2 font-medium leading-relaxed text-slate-900 dark:text-white">
                      <span className="font-bold text-blue-700 dark:text-blue-300">{i + 1}.</span>
                      <span>{q.prompt}</span>
                    </p>
                    <QuestionOptions
                      questionId={`listening-${q.id}`}
                      options={q.options}
                      value={value}
                      onChange={(index) => setAnswer(q.id, index)}
                    />
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center dark:border-slate-600">
            <p className="font-medium text-slate-800 dark:text-slate-100">
              Questions hidden until the audio finishes.
            </p>
            <p className="muted mt-1 text-sm">
              Press <strong>Play audio</strong> above. The questions and answer choices will appear
              automatically when playback ends.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <button
            type="button"
            className="btn-secondary"
            disabled={step === 0}
            onClick={() => goTo(step - 1)}
          >
            ← Previous audio
          </button>
          <span className="muted text-xs">
            Audio {step + 1} / {steps.length}
          </span>
          {step < steps.length - 1 ? (
            <button type="button" className="btn-primary" onClick={() => goTo(step + 1)}>
              Next audio →
            </button>
          ) : (
            <a href="#listening-submit" className="btn-primary">
              Go to submit ↓
            </a>
          )}
        </div>
      </section>

      <section id="listening-submit" className="card space-y-4" aria-label="Submit Listening section">
        {confirming && unanswered > 0 && (
          <Alert kind="warn">
            You still have <strong>{unanswered}</strong> unanswered question{unanswered === 1 ? "" : "s"}.
            Unanswered questions score 0. Submit anyway, or keep working.
          </Alert>
        )}
        {expired && (
          <Alert kind="warn">Section time is up. Your Listening section is being submitted.</Alert>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Ready to submit Listening?
            </h2>
            <p className="muted text-sm">
              {answeredItems} of {totalItems} answered
              {unanswered === 0 ? " · every question has an answer" : ` · ${unanswered} unanswered`}.
              You cannot return to Listening after submitting.
            </p>
          </div>
          {confirming && unanswered > 0 ? (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button type="button" className="btn-primary" onClick={requestSubmit}>
                Submit Listening anyway
              </button>
            </div>
          ) : (
            <button type="button" className="btn-primary" onClick={requestSubmit}>
              Submit Listening
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

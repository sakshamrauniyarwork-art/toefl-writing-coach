"use client";

import { formatClock } from "@/lib/timer";
import { TOEFL_SOURCE_URLS, TOEFL_TASK_FRAMES } from "@/lib/toefl-resources";
import type { Prompt } from "@/lib/types";
import { TaskBadge } from "./ui";

export function PromptCard({ prompt, compact = false }: { prompt: Prompt; compact?: boolean }) {
  return (
    <article className="card space-y-4" aria-label="Writing prompt">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <TaskBadge type={prompt.type} />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {formatClock(prompt.time_limit_seconds)} time limit
            {prompt.difficulty === "hard" ? " · Hard" : " · Standard"}
          </span>
        </div>
        {prompt.type === "email" && (
          <span className="chip bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
            {prompt.category} · {prompt.setting === "academic" ? "Academic" : "Social"}
          </span>
        )}
      </div>

      {prompt.type === "email" ? (
        <>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Scenario
            </h2>
            <p className="mt-1 text-base leading-relaxed text-slate-900 dark:text-white">
              {prompt.situation}
            </p>
          </div>
          <div>
            <h2 className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white">
              {TOEFL_TASK_FRAMES.email.lead(prompt.recipient)}
            </h2>
            <ol className="mt-2 space-y-2">
              {prompt.instructions.map((instruction, i) => (
                <li key={i} className="flex gap-2 text-base leading-relaxed text-slate-900 dark:text-white">
                  <span className="font-bold text-blue-700 dark:text-blue-300">{i + 1}.</span>
                  <span>{instruction}</span>
                </li>
              ))}
            </ol>
          </div>
          {!compact && <p className="muted text-xs">{TOEFL_TASK_FRAMES.email.time_note}</p>}
        </>
      ) : (
        <>
          <h2 className="text-base font-semibold leading-relaxed text-slate-900 dark:text-white">
            {TOEFL_TASK_FRAMES.discussion.lead(prompt.course)}
          </h2>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              In your response, you should
            </h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-900 dark:text-white">
              {TOEFL_TASK_FRAMES.discussion.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Professor&apos;s post
            </h3>
            <p className="mt-1 text-base leading-relaxed text-slate-900 dark:text-white">
              {prompt.professor_post}
            </p>
          </div>
          {/* Collapsible on mobile, always open on md+ via CSS using details with open default */}
          <details open className="group rounded-xl border border-slate-200 px-3 py-2 dark:border-slate-700">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800 dark:text-slate-100">
              Classmate posts <span className="muted font-normal md:hidden">(tap to expand)</span>
            </summary>
            <div className="mt-3 space-y-3">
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
          {!compact && (
            <p className="muted text-xs">
              {TOEFL_TASK_FRAMES.discussion.hint}
            </p>
          )}
        </>
      )}

      <p className="border-t border-slate-200 pt-3 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:text-slate-300">
        Task format follows the{" "}
        <a
          href={TOEFL_SOURCE_URLS.writing_section}
          target="_blank"
          rel="noreferrer"
          className="font-semibold underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300"
        >
          official ETS TOEFL iBT Writing section
        </a>
        .
        {prompt.type === "discussion" &&
          " Graded against the official ETS Writing for an Academic Discussion rubric."}{" "}
        This is an original practice prompt, not an ETS item.
      </p>
    </article>
  );
}

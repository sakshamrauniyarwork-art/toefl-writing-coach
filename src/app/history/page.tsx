"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import { EmptyState, PageHeader, TaskBadge } from "@/components/ui";
import { ScoreBadge } from "@/components/ScoreBadge";

export default function HistoryPage() {
  const router = useRouter();
  const { data, ready, deleteAttempt } = useCoach();
  const [filter, setFilter] = useState<"all" | "email" | "discussion">("all");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const attempts = data.attempts
    .filter((a) => filter === "all" || a.task_type === filter)
    .slice()
    .reverse();

  return (
    <div className="space-y-5">
      <PageHeader title="History" subtitle="Reopen any feedback report or remove an attempt." />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by task">
        {(["all", "email", "discussion"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setFilter(option)}
            aria-pressed={filter === option}
            className={filter === option ? "btn-primary !py-1.5" : "btn-secondary !py-1.5"}
          >
            {option === "all" ? "All tasks" : option === "email" ? "Email" : "Discussion"}
          </button>
        ))}
      </div>

      {!ready ? (
        <p className="muted">Loading history…</p>
      ) : attempts.length === 0 ? (
        <EmptyState
          title="No attempts to show"
          body="Finish a writing task and its feedback will appear here."
        />
      ) : (
        <div className="card overflow-x-auto p-0 sm:p-0">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wide muted dark:border-slate-700">
                <th scope="col" className="px-4 py-3">Date</th>
                <th scope="col" className="px-4 py-3">Task</th>
                <th scope="col" className="px-4 py-3">Words</th>
                <th scope="col" className="px-4 py-3">Score</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => router.push(`/feedback/${a.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/feedback/${a.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="link"
                  aria-label={`Open feedback for ${a.task_type} attempt on ${new Date(a.created_at).toLocaleString()}, score ${a.feedback.score} of 5`}
                  className="cursor-pointer border-b border-slate-100 transition hover:bg-slate-50 focus:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800/60 dark:focus:bg-slate-800"
                >
                  <td className="px-4 py-3">{new Date(a.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3"><TaskBadge type={a.task_type} /></td>
                  <td className="px-4 py-3 tabular-nums">{a.feedback.word_count}</td>
                  <td className="px-4 py-3"><ScoreBadge score={a.feedback.score} size="sm" /></td>
                  <td className="px-4 py-3 text-right">
                    {confirmDelete === a.id ? (
                      <span className="inline-flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => { deleteAttempt(a.id); setConfirmDelete(null); }}
                          className="text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="text-xs font-semibold text-slate-600 hover:underline dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setConfirmDelete(a.id); }}
                        className="text-xs font-semibold text-slate-600 hover:text-red-700 hover:underline dark:text-slate-300 dark:hover:text-red-300"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

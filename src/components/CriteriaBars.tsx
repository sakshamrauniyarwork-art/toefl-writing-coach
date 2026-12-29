import type { CriterionResult } from "@/lib/types";

export function CriteriaBars({ criteria }: { criteria: CriterionResult[] }) {
  return (
    <ul className="space-y-4">
      {criteria.map((c) => (
        <li key={c.name}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold text-slate-900 dark:text-white">{c.name}</span>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{c.score}/5</span>
          </div>
          <div
            className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
            role="progressbar"
            aria-label={`${c.name} score`}
            aria-valuenow={c.score}
            aria-valuemin={0}
            aria-valuemax={5}
          >
            <div
              className={`h-full rounded-full ${
                c.score >= 4 ? "bg-emerald-600" : c.score === 3 ? "bg-amber-500" : "bg-rose-500"
              }`}
              style={{ width: `${(c.score / 5) * 100}%` }}
            />
          </div>
          <p className="muted mt-1.5 text-sm">{c.comment}</p>
          {c.evidence && c.evidence !== "none" && (
            <p className="mt-1 text-xs italic text-slate-600 dark:text-slate-300">
              Evidence: “{c.evidence}”
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

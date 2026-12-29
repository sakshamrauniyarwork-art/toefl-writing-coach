import { SCORE_LABELS } from "@/lib/constants";

export function ScoreBadge({ score, size = "lg" }: { score: number; size?: "sm" | "lg" }) {
  const color =
    score >= 4
      ? "bg-emerald-50 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-100 dark:border-emerald-700"
      : score === 3
        ? "bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700"
        : "bg-rose-50 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-100 dark:border-rose-700";
  if (size === "sm") {
    return (
      <span className={`chip border ${color}`} aria-label={`Score ${score} of 5, ${SCORE_LABELS[score] ?? ""}`}>
        {score}/5
      </span>
    );
  }
  return (
    <div className={`inline-flex flex-col items-center rounded-2xl border px-6 py-3 ${color}`}>
      <span className="text-4xl font-extrabold leading-none" aria-hidden="true">{score}</span>
      <span className="mt-1 text-xs font-semibold uppercase tracking-wide">out of 5</span>
      <span className="mt-1 text-sm font-medium">{SCORE_LABELS[score] ?? ""}</span>
    </div>
  );
}

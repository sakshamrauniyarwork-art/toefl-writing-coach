"use client";

import type { Attempt } from "@/lib/types";

function taskColor(task: "email" | "discussion") {
  return task === "email" ? "#1d4ed8" : "#0f766e";
}

/** Line chart of the last 10 attempts (per task) with a linear trend line. */
export function ScoreLineChart({ attempts }: { attempts: Attempt[] }) {
  const last10 = attempts.slice(-10);
  const width = 640;
  const height = 240;
  const pad = { left: 36, right: 16, top: 16, bottom: 34 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;
  const xFor = (i: number) =>
    pad.left + (last10.length <= 1 ? chartW / 2 : (i / (last10.length - 1)) * chartW);
  const yFor = (score: number) => pad.top + chartH - (score / 5) * chartH;

  const points = last10.map((a, i) => ({ x: xFor(i), y: yFor(a.feedback.score), attempt: a }));
  const trend = linearTrend(points.map((p) => p.attempt.feedback.score));
  const trendPath = trend
    ? `M ${xFor(0)} ${yFor(trend.at(0)!)} L ${xFor(Math.max(0, last10.length - 1))} ${yFor(trend.at(-1)!)}`
    : null;

  return (
    <div className="card">
      <h2 className="mb-1 text-lg font-bold text-slate-900 dark:text-white">Scores over time</h2>
      <p className="muted mb-3 text-xs">Last 10 attempts · blue = email, teal = discussion, dashed = trend</p>
      {last10.length === 0 ? (
        <p className="muted py-8 text-center text-sm">Complete a practice attempt to see your trend.</p>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`Line chart of the last ${last10.length} scores. ${last10.map((a, i) => `Attempt ${i + 1}: ${a.task_type} ${a.feedback.score} of 5`).join("; ")}.`}
          className="w-full"
        >
          {[0, 1, 2, 3, 4, 5].map((tick) => (
            <g key={tick}>
              <line
                x1={pad.left} x2={width - pad.right} y1={yFor(tick)} y2={yFor(tick)}
                className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="1"
              />
              <text x={pad.left - 8} y={yFor(tick) + 4} textAnchor="end" className="fill-slate-500 text-[11px]">
                {tick}
              </text>
            </g>
          ))}
          {trendPath && (
            <path d={trendPath} fill="none" stroke="#64748b" strokeWidth="2" strokeDasharray="6 4" />
          )}
          <polyline
            fill="none"
            stroke="#94a3b8"
            strokeWidth="1.5"
            points={points.map((p) => `${p.x},${p.y}`).join(" ")}
          />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={p.x} cy={p.y} r="5" fill={taskColor(p.attempt.task_type)}>
                <title>{`Attempt ${i + 1}: ${p.attempt.task_type}, score ${p.attempt.feedback.score}/5`}</title>
              </circle>
              <text x={p.x} y={height - 8} textAnchor="middle" className="fill-slate-500 text-[11px]">
                {i + 1}
              </text>
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

function linearTrend(values: number[]): [number, number] | null {
  if (values.length < 2) return null;
  const n = values.length;
  const meanX = (n - 1) / 2;
  const meanY = values.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  values.forEach((y, x) => {
    num += (x - meanX) * (y - meanY);
    den += (x - meanX) ** 2;
  });
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;
  return [intercept, intercept + slope * (n - 1)];
}

/** Horizontal bar chart of average per criterion; weakest highlighted. */
export function CriterionBarChart({
  averages,
}: {
  averages: { name: string; average: number; count: number }[];
}) {
  const weakest = averages.length > 0 ? averages.reduce((a, b) => (b.average < a.average ? b : a)) : null;
  return (
    <div className="card">
      <h2 className="mb-1 text-lg font-bold text-slate-900 dark:text-white">Average by criterion</h2>
      <p className="muted mb-4 text-xs">Across all your attempts · weakest criterion highlighted</p>
      {averages.length === 0 ? (
        <p className="muted py-8 text-center text-sm">No criterion data yet.</p>
      ) : (
        <ul className="space-y-3">
          {averages.map((item) => {
            const isWeakest = weakest?.name === item.name;
            return (
              <li key={item.name}>
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className={`font-medium ${isWeakest ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-white"}`}>
                    {item.name} {isWeakest && <span className="chip ml-1 bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-100">weakest</span>}
                  </span>
                  <span className="font-bold tabular-nums text-slate-800 dark:text-slate-100">
                    {item.average.toFixed(1)}/5
                  </span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <div
                    className={`h-full rounded-full ${isWeakest ? "bg-rose-500" : "bg-blue-600"}`}
                    style={{ width: `${(item.average / 5) * 100}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

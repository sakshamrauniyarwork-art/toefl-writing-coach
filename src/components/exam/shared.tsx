"use client";

import { useEffect, useState } from "react";

/** Re-renders on an interval and returns the current epoch ms. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** True after the first client render, so browser-only APIs can be rendered safely. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

export function QuestionOptions({
  questionId,
  options,
  value,
  onChange,
  disabled = false,
}: {
  questionId: string;
  options: readonly string[];
  value: number | undefined;
  onChange: (index: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label="Answer choices">
      {options.map((option, index) => {
        const checked = value === index;
        return (
          <label
            key={`${questionId}-${index}`}
            className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-relaxed transition ${
              checked
                ? "border-blue-600 bg-blue-50 text-slate-900 dark:border-blue-400 dark:bg-blue-950/50 dark:text-white"
                : "border-slate-200 bg-white text-slate-800 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-blue-700"
            } ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
          >
            <input
              type="radio"
              name={questionId}
              value={index}
              checked={checked}
              disabled={disabled}
              onChange={() => onChange(index)}
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full border text-xs font-bold ${
                checked
                  ? "border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-500"
                  : "border-slate-300 bg-white text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
              }`}
            >
              {optionLetter(index)}
            </span>
            <span>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

export function ProgressPill({ label, value }: { label: string; value: string }) {
  return (
    <span className="chip bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  );
}

export function StepPalette({
  items,
  current,
  onSelect,
  ariaLabel,
}: {
  items: { key: string; label: string; done: boolean; current?: boolean; title?: string }[];
  current?: number;
  onSelect: (index: number) => void;
  ariaLabel: string;
}) {
  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      {items.map((item, index) => {
        const active = current === index || item.current;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelect(index)}
            aria-current={active ? "step" : undefined}
            title={item.title ?? item.label}
            aria-label={`${item.label}${item.done ? " (answered or played)" : ""}`}
            className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-1.5 text-xs font-semibold transition ${
              active
                ? "border-blue-600 bg-blue-600 text-white dark:border-blue-400 dark:bg-blue-500"
                : item.done
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-emerald-500 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

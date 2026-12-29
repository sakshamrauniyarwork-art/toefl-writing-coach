"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  clearDraft,
  emptyAppData,
  saveDraft,
  storage,
} from "@/lib/storage";
import { appendFingerprint, appendRecentPrompt } from "@/lib/dedupe";
import {
  MIXED_SESSION_QUEUE,
} from "@/lib/constants";
import { clearActiveExamSession } from "@/lib/exam-session";
import type { ExamResult } from "@/lib/exam-types";
import type {
  AppData,
  Attempt,
  Draft,
  Prompt,
  PromptSummary,
  Settings,
  TaskType,
} from "@/lib/types";

interface CoachContextValue {
  data: AppData;
  ready: boolean;
  updateSettings: (patch: Partial<Settings>) => void;
  addAttempt: (attempt: Attempt) => void;
  deleteAttempt: (id: string) => void;
  addExamResult: (result: ExamResult) => void;
  deleteExamResult: (id: string) => void;
  resetAll: () => Promise<void>;
  saveDraftFor: (taskType: TaskType, draft: Draft) => void;
  clearDraftFor: (taskType: TaskType) => void;
  recordPrompt: (prompt: Prompt) => void;
  setActivePrompt: (prompt: Prompt | null) => void;
  startMixedSession: () => void;
  startTargetedPractice: (task: TaskType, criterion: string) => void;
  endSession: () => void;
  nextSessionStep: () => TaskType | null;
}

const CoachContext = createContext<CoachContextValue | null>(null);

export function CoachProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(emptyAppData);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    storage.load().then((loaded) => {
      if (active) {
        setData(loaded);
        setReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", data.settings.dark_mode);
    document.documentElement.style.colorScheme = data.settings.dark_mode ? "dark" : "light";
  }, [data.settings.dark_mode]);

  const mutate = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      const next = updater(prev);
      void storage.save(next);
      return next;
    });
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => mutate((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    })),
    [mutate],
  );

  const addAttempt = useCallback(
    (attempt: Attempt) => mutate((prev) => ({
      ...prev,
      attempts: [...prev.attempts, attempt],
      drafts: Object.fromEntries(
        Object.entries(prev.drafts).filter(([key]) => key !== attempt.task_type),
      ) as AppData["drafts"],
    })),
    [mutate],
  );

  const deleteAttempt = useCallback(
    (id: string) => mutate((prev) => ({
      ...prev,
      attempts: prev.attempts.filter((a) => a.id !== id),
    })),
    [mutate],
  );

  const addExamResult = useCallback(
    (result: ExamResult) => mutate((prev) => ({
      ...prev,
      exam_results: [...prev.exam_results, result].slice(-50),
    })),
    [mutate],
  );

  const deleteExamResult = useCallback(
    (id: string) => mutate((prev) => ({
      ...prev,
      exam_results: prev.exam_results.filter((r) => r.id !== id),
    })),
    [mutate],
  );

  const resetAll = useCallback(async () => {
    const fresh = emptyAppData();
    setData(fresh);
    clearActiveExamSession();
    await storage.clear();
    await storage.save(fresh);
  }, []);

  const saveDraftFor = useCallback(
    (taskType: TaskType, draft: Draft) => mutate((prev) => saveDraft(prev, taskType, draft)),
    [mutate],
  );

  const clearDraftFor = useCallback(
    (taskType: TaskType) => mutate((prev) => clearDraft(prev, taskType)),
    [mutate],
  );

  const recordPrompt = useCallback(
    (prompt: Prompt) => mutate((prev) => ({
      ...prev,
      fingerprints: appendFingerprint(prev.fingerprints, prompt),
      recent_prompts: appendRecentPrompt(prev.recent_prompts, prompt),
    })),
    [mutate],
  );

  const setActivePrompt = useCallback(
    (prompt: Prompt | null) => mutate((prev) => ({ ...prev, active_prompt: prompt })),
    [mutate],
  );

  const startMixedSession = useCallback(() => mutate((prev) => ({
    ...prev,
    session: { queue: [...MIXED_SESSION_QUEUE], index: 0 },
  })), [mutate]);

  const startTargetedPractice = useCallback(
    (task: TaskType, criterion: string) => mutate((prev) => ({
      ...prev,
      session: { queue: [task], index: 0, target_criterion: criterion },
    })),
    [mutate],
  );

  const endSession = useCallback(() => mutate((prev) => ({ ...prev, session: null })), [mutate]);

  const nextSessionStep = useCallback((): TaskType | null => {
    if (!data.session) return null;
    const nextIndex = data.session.index + 1;
    if (nextIndex >= data.session.queue.length) {
      mutate((prev) => ({ ...prev, session: null }));
      return null;
    }
    const nextType = data.session.queue[nextIndex]!;
    mutate((prev) => ({
      ...prev,
      session: prev.session ? { ...prev.session, index: nextIndex } : null,
    }));
    return nextType;
  }, [data.session, mutate]);

  return (
    <CoachContext.Provider
      value={{
        data,
        ready,
        updateSettings,
        addAttempt,
        deleteAttempt,
        addExamResult,
        deleteExamResult,
        resetAll,
        saveDraftFor,
        clearDraftFor,
        recordPrompt,
        setActivePrompt,
        startMixedSession,
        startTargetedPractice,
        endSession,
        nextSessionStep,
      }}
    >
      {children}
    </CoachContext.Provider>
  );
}

export function useCoach(): CoachContextValue {
  const ctx = useContext(CoachContext);
  if (!ctx) throw new Error("useCoach must be used inside CoachProvider");
  return ctx;
}

/** Pure analytics helpers shared by Dashboard and Progress. */
export function averageScorePerTask(attempts: Attempt[], task: TaskType): number | null {
  const list = attempts.filter((a) => a.task_type === task);
  if (list.length === 0) return null;
  return list.reduce((sum, a) => sum + a.feedback.score, 0) / list.length;
}

export function lastFiveScores(attempts: Attempt[]): Attempt[] {
  return attempts.slice(-5).reverse();
}

function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function practiceStreak(attempts: Attempt[], now = new Date()): number {
  if (attempts.length === 0) return 0;
  const days = new Set(attempts.map((a) => localDayKey(new Date(a.created_at))));
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let streak = 0;
  // Allow starting the streak today or yesterday.
  if (!days.has(localDayKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (days.has(localDayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function criterionAverages(attempts: Attempt[]): { name: string; average: number; count: number }[] {
  const totals = new Map<string, { sum: number; count: number }>();
  for (const attempt of attempts) {
    for (const criterion of attempt.feedback.criteria) {
      const entry = totals.get(criterion.name) ?? { sum: 0, count: 0 };
      entry.sum += criterion.score;
      entry.count += 1;
      totals.set(criterion.name, entry);
    }
  }
  return [...totals.entries()]
    .map(([name, v]) => ({ name, average: v.sum / v.count, count: v.count }))
    .sort((a, b) => a.average - b.average);
}

export function weakestCriterion(attempts: Attempt[]): string | null {
  const sorted = criterionAverages(attempts);
  return sorted.length > 0 ? sorted[0]!.name : null;
}

export function strongestCriterion(attempts: Attempt[]): string | null {
  const sorted = criterionAverages(attempts);
  return sorted.length > 0 ? sorted[sorted.length - 1]!.name : null;
}

export function recentPromptSummaries(data: AppData): PromptSummary[] {
  return data.recent_prompts;
}

import type { ExamResult } from "./exam-types";
import type { AppData, Draft, Settings, TaskType } from "./types";

/**
 * Small storage abstraction. v1 uses localStorage; a future server build can
 * supply a SQLite/Postgres implementation with the same async interface.
 */
export interface StorageAdapter {
  load(): Promise<AppData>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

export const STORAGE_KEY = "toefl-writing-coach:v1";

export const DEFAULT_SETTINGS: Settings = {
  default_timer_on: true,
  difficulty: "standard",
  dark_mode: false,
};

export function emptyAppData(): AppData {
  return {
    attempts: [],
    drafts: {},
    active_prompt: null,
    fingerprints: [],
    recent_prompts: [],
    settings: { ...DEFAULT_SETTINGS },
    session: null,
    exam_results: [],
  };
}

/** Defensive normalization so old/partial localStorage payloads never crash the UI. */
export function normalizeAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== "object") return emptyAppData();
  const obj = raw as Partial<AppData>;
  return {
    attempts: Array.isArray(obj.attempts) ? obj.attempts : [],
    drafts: obj.drafts && typeof obj.drafts === "object" ? obj.drafts : {},
    active_prompt: obj.active_prompt ?? null,
    fingerprints: Array.isArray(obj.fingerprints) ? obj.fingerprints.slice(-200) : [],
    recent_prompts: Array.isArray(obj.recent_prompts) ? obj.recent_prompts.slice(-30) : [],
    settings: { ...DEFAULT_SETTINGS, ...(obj.settings ?? {}) },
    session: obj.session ?? null,
    exam_results: Array.isArray(obj.exam_results) ? (obj.exam_results as ExamResult[]).slice(-50) : [],
  };
}

export class LocalStorageAdapter implements StorageAdapter {
  async load(): Promise<AppData> {
    if (typeof window === "undefined") return emptyAppData();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? normalizeAppData(JSON.parse(raw)) : emptyAppData();
    } catch {
      return emptyAppData();
    }
  }

  async save(data: AppData): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Quota or private-mode failure: keep the app usable in memory.
    }
  }

  async clear(): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export const storage: StorageAdapter = new LocalStorageAdapter();

export function saveDraft(data: AppData, taskType: TaskType, draft: Draft): AppData {
  return { ...data, drafts: { ...data.drafts, [taskType]: draft } };
}

export function clearDraft(data: AppData, taskType: TaskType): AppData {
  const drafts = { ...data.drafts };
  delete drafts[taskType];
  return { ...data, drafts };
}

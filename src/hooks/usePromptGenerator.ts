"use client";

import { useCallback, useState } from "react";
import { useCoach } from "./useCoach";
import { RECIPIENTS } from "@/lib/constants";
import { seededPick } from "@/lib/dedupe";
import { DISCUSSION_TOPICS, EMAIL_CATEGORIES, type Difficulty, type Prompt, type TaskType } from "@/lib/types";

export interface GenerateOptions {
  difficulty?: Difficulty;
  target_criterion?: string;
  category?: string;
  recipient?: string;
  topic?: string;
}

export function usePromptGenerator() {
  const { data, recordPrompt, setActivePrompt } = useCoach();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [source, setSource] = useState<"ai" | "builtin" | null>(null);

  const generate = useCallback(
    async (taskType: TaskType, options: GenerateOptions = {}): Promise<Prompt | null> => {
      setLoading(true);
      setError(null);
      setNotice(null);
      const seed = Math.floor(Math.random() * 2_000_000_000);
      try {
        const body = {
          task_type: taskType,
          difficulty: options.difficulty ?? data.settings.difficulty,
          category: options.category ?? (taskType === "email" ? seededPick(EMAIL_CATEGORIES, seed) : undefined),
          recipient: options.recipient ?? (taskType === "email" ? seededPick(RECIPIENTS, seed + 17) : undefined),
          topic: options.topic ?? (taskType === "discussion" ? seededPick(DISCUSSION_TOPICS, seed + 31) : undefined),
          recent_prompts: data.recent_prompts.slice(-30),
          recent_fingerprints: data.fingerprints.map((f) => f.fingerprint),
          seed,
          target_criterion: options.target_criterion,
        };
        const response = await fetch("/api/generate-prompt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = (await response.json()) as {
          prompt?: Prompt;
          error?: string;
          source?: "ai" | "builtin";
          notice?: string;
        };
        if (!response.ok || !json.prompt) {
          throw new Error(json.error ?? "Could not generate a prompt.");
        }
        setSource(json.source ?? "ai");
        setNotice(json.notice ?? null);
        recordPrompt(json.prompt);
        // Make the freshly generated prompt the active one immediately so the
        // Dashboard start buttons (and mixed sessions) open the new prompt
        // instead of reusing whatever prompt was left over from last time.
        setActivePrompt(json.prompt);
        return json.prompt;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not generate a prompt.");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [data.recent_prompts, data.fingerprints, data.settings.difficulty, recordPrompt, setActivePrompt],
  );

  return { generate, loading, error, setError, notice, source };
}

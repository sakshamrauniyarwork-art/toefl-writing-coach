"use client";

import { useEffect, useState } from "react";

export interface AiConfig {
  prompt_ai: boolean;
  grading_ai: boolean;
  /** Which grading engine /api/grade will use for this server configuration. */
  grading_engine: "ai" | "builtin";
}

let cached: AiConfig | null = null;
let inflight: Promise<AiConfig> | null = null;

const UNKNOWN_CONFIG: AiConfig = { prompt_ai: true, grading_ai: true, grading_engine: "ai" };

function normalizeConfig(raw: Partial<AiConfig>): AiConfig {
  const promptAi = raw.prompt_ai ?? true;
  const gradingAi = raw.grading_ai ?? true;
  return {
    prompt_ai: promptAi,
    grading_ai: gradingAi,
    grading_engine: raw.grading_engine ?? (gradingAi ? "ai" : "builtin"),
  };
}

function loadAiConfig(): Promise<AiConfig> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetch("/api/config", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<Partial<AiConfig>>) : UNKNOWN_CONFIG))
      .then((config) => {
        const normalized = normalizeConfig(config);
        cached = normalized;
        return normalized;
      })
      .catch(() => UNKNOWN_CONFIG)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Tells the UI whether server-side AI prompt generation / grading is configured. */
export function useAiConfig(): AiConfig | null {
  const [config, setConfig] = useState<AiConfig | null>(cached);
  useEffect(() => {
    let active = true;
    void loadAiConfig().then((value) => {
      if (active) setConfig(value);
    });
    return () => {
      active = false;
    };
  }, []);
  return config;
}

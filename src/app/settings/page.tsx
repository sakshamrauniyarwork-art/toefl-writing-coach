"use client";

import { useState } from "react";
import { useCoach } from "@/hooks/useCoach";
import { Alert, PageHeader } from "@/components/ui";
import { TOEFL_SOURCES } from "@/lib/toefl-resources";
import type { Difficulty } from "@/lib/types";

export default function SettingsPage() {
  const { data, updateSettings, resetAll } = useCoach();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  async function doReset() {
    await resetAll();
    setConfirmReset(false);
    setResetDone(true);
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Settings" subtitle="Preferences are stored locally in this browser." />

      {resetDone && <Alert kind="info">All data has been reset.</Alert>}

      <section className="card space-y-5" aria-label="Practice settings">
        <fieldset>
          <legend className="text-sm font-bold text-slate-900 dark:text-white">Default timer</legend>
          <p className="muted mb-2 text-xs">7:00 for Email, 10:00 for Academic Discussion. You can still toggle it off per attempt.</p>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-900 dark:text-white">
            <input
              type="checkbox"
              checked={data.settings.default_timer_on}
              onChange={(e) => updateSettings({ default_timer_on: e.target.checked })}
              className="h-4 w-4 rounded border-slate-400"
            />
            Timer on by default
          </label>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-bold text-slate-900 dark:text-white">Difficulty</legend>
          <p className="muted mb-2 text-xs">Hard prompts introduce tone challenges or subtle tradeoffs.</p>
          <div className="flex gap-2" role="radiogroup" aria-label="Difficulty">
            {(["standard", "hard"] as Difficulty[]).map((level) => (
              <label key={level} className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm capitalize dark:border-slate-700">
                <input
                  type="radio"
                  name="difficulty"
                  value={level}
                  checked={data.settings.difficulty === level}
                  onChange={() => updateSettings({ difficulty: level })}
                  className="h-4 w-4"
                />
                <span className="text-slate-900 dark:text-white">{level}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-bold text-slate-900 dark:text-white">Appearance</legend>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-900 dark:text-white">
            <input
              type="checkbox"
              checked={data.settings.dark_mode}
              onChange={(e) => updateSettings({ dark_mode: e.target.checked })}
              className="h-4 w-4 rounded border-slate-400"
            />
            Dark mode
          </label>
        </fieldset>
      </section>

      <section className="card space-y-3" aria-labelledby="toefl-resources-heading">
        <h2 id="toefl-resources-heading" className="text-lg font-bold text-slate-900 dark:text-white">
          Official TOEFL resources used
        </h2>
        <p className="muted text-sm">
          Task formats and scoring follow these public ETS documents. Practice prompts in this app are
          original and are not official ETS test items.
        </p>
        <ul className="space-y-3">
          {TOEFL_SOURCES.map((source) => (
            <li key={source.id}>
              <a
                href={source.url}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-200"
              >
                {source.title}
              </a>
              <p className="muted mt-0.5 text-xs">
                {source.publisher} · accessed {source.accessed}. Used for: {source.used_for}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="card border-red-200 dark:border-red-900" aria-labelledby="danger-heading">
        <h2 id="danger-heading" className="text-lg font-bold text-slate-900 dark:text-white">Reset all data</h2>
        <p className="muted mt-1 text-sm">
          Permanently deletes all attempts, feedback, drafts, settings, and prompt history from this browser.
        </p>
        {confirmReset ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={doReset} className="btn-danger">Yes, delete everything</button>
            <button type="button" onClick={() => setConfirmReset(false)} className="btn-secondary">Cancel</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className="btn-secondary mt-4 border-red-300 text-red-800 dark:border-red-800 dark:text-red-200">
            Reset all data
          </button>
        )}
      </section>
    </div>
  );
}

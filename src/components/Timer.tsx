"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { createTimerState, formatClock, timerReducer } from "@/lib/timer";

export function useWritingTimer(limitSeconds: number, enabled: boolean, startedAt: number | null, initialElapsed = 0) {
  const [state, dispatch] = useReducer(
    timerReducer,
    { limitSeconds, enabled, startedAt, initialElapsed },
    ({ limitSeconds: limit, enabled: on, startedAt: start, initialElapsed: elapsed }) =>
      timerReducer(createTimerState(limit, on), {
        type: "SYNC",
        limit_seconds: limit,
        enabled: on,
        elapsed_seconds: elapsed,
        started_at: start,
      }),
  );

  useEffect(() => {
    dispatch({
      type: "SYNC",
      limit_seconds: limitSeconds,
      enabled,
      elapsed_seconds: startedAt ? state.elapsed_seconds : 0,
      started_at: startedAt,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limitSeconds, enabled, startedAt, initialElapsed]);

  useEffect(() => {
    if (startedAt == null || !enabled) return;
    const tick = () => dispatch({ type: "TICK", now: Date.now(), started_at: startedAt });
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt, enabled]);

  return state;
}

export function TimerDisplay({
  remainingSeconds,
  expired,
  enabled,
  limitSeconds,
}: {
  remainingSeconds: number;
  expired: boolean;
  enabled: boolean;
  limitSeconds: number;
}) {
  const [announcement, setAnnouncement] = useState("");
  const lastAnnounced = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setAnnouncement("Timer off. Practice without a time limit.");
      return;
    }
    if (expired) {
      if (lastAnnounced.current !== 0) {
        lastAnnounced.current = 0;
        setAnnouncement("Time is up. You can keep writing or submit.");
      }
      return;
    }
    const milestones = [60, 30, 10];
    for (const milestone of milestones) {
      if (remainingSeconds <= milestone && (lastAnnounced.current == null || lastAnnounced.current > milestone)) {
        lastAnnounced.current = milestone;
        setAnnouncement(`${milestone} seconds remaining.`);
        return;
      }
    }
  }, [remainingSeconds, expired, enabled]);

  const color = !enabled
    ? "text-slate-600 dark:text-slate-300"
    : expired
      ? "text-red-700 dark:text-red-400"
      : remainingSeconds <= 60
        ? "text-amber-700 dark:text-amber-400"
        : "text-slate-900 dark:text-white";

  return (
    <div className="flex items-center gap-2">
      <span className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</span>
      <span aria-hidden="true" className="text-lg">⏱</span>
      <span
        aria-label={enabled ? `${formatClock(remainingSeconds)} remaining of ${formatClock(limitSeconds)}` : "Timer off"}
        className={`font-mono text-xl font-bold tabular-nums ${color}`}
      >
        {enabled ? formatClock(remainingSeconds) : "OFF"}
      </span>
    </div>
  );
}

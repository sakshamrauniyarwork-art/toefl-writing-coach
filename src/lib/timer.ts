export type TimerPhase = "idle" | "running" | "amber" | "expired" | "paused";

export interface TimerState {
  phase: TimerPhase;
  remaining_seconds: number;
  elapsed_seconds: number;
  limit_seconds: number;
  enabled: boolean;
  /** True once remaining reached 0 while enabled. Never blocks submission. */
  expired: boolean;
}

export interface TimerAction {
  type: "START" | "TICK" | "TOGGLE_TIMER" | "RESET" | "SYNC";
  now?: number;
  limit_seconds?: number;
  started_at?: number | null;
  elapsed_seconds?: number;
  enabled?: boolean;
}

export function createTimerState(limitSeconds: number, enabled = true): TimerState {
  return {
    phase: enabled ? "idle" : "paused",
    remaining_seconds: limitSeconds,
    elapsed_seconds: 0,
    limit_seconds: limitSeconds,
    enabled,
    expired: false,
  };
}

function phaseFor(remaining: number, state: TimerState, running: boolean): TimerPhase {
  if (!state.enabled) return "paused";
  if (state.expired || remaining <= 0) return "expired";
  if (!running) return "idle";
  if (remaining <= 60) return "amber";
  return "running";
}

/**
 * Pure reducer for timer transitions.
 * - START begins counting from elapsed_seconds (supports resuming a draft).
 * - TICK recomputes remaining from the wall clock so background tabs stay accurate.
 * - At <=60s left the phase becomes "amber"; at 0 it becomes "expired" ("red"
 *   denotes the <=10s final countdown visual). Expiry never disables submission.
 */
export function timerReducer(state: TimerState, action: TimerAction): TimerState {
  switch (action.type) {
    case "START": {
      const started = { ...state, enabled: true, expired: false };
      if (action.limit_seconds !== undefined) started.limit_seconds = action.limit_seconds;
      if (action.elapsed_seconds !== undefined) started.elapsed_seconds = action.elapsed_seconds;
      const remaining = Math.max(0, started.limit_seconds - started.elapsed_seconds);
      return {
        ...started,
        phase: phaseFor(remaining, started, true),
        remaining_seconds: remaining,
      };
    }
    case "TICK": {
      if (state.phase !== "running" && state.phase !== "amber") return state;
      if (action.started_at == null || action.now == null) return state;
      const elapsed = Math.max(
        state.elapsed_seconds,
        Math.floor((action.now - action.started_at) / 1000),
      );
      const remaining = Math.max(0, state.limit_seconds - elapsed);
      const expired = remaining === 0;
      const phase = expired ? "expired" : remaining <= 60 ? "amber" : "running";
      return {
        ...state,
        elapsed_seconds: elapsed,
        remaining_seconds: remaining,
        expired,
        phase,
      };
    }
    case "TOGGLE_TIMER": {
      const enabled = action.enabled ?? !state.enabled;
      const next: TimerState = { ...state, enabled, expired: enabled ? state.expired : false };
      const remaining = Math.max(0, next.limit_seconds - next.elapsed_seconds);
      return {
        ...next,
        remaining_seconds: remaining,
        phase: phaseFor(remaining, next, next.phase === "running" || next.phase === "amber"),
      };
    }
    case "SYNC": {
      const limit = action.limit_seconds ?? state.limit_seconds;
      const elapsed = action.elapsed_seconds ?? 0;
      const enabled = action.enabled ?? state.enabled;
      const remaining = Math.max(0, limit - elapsed);
      const expired = enabled && remaining === 0;
      const running = action.started_at != null;
      return {
        limit_seconds: limit,
        elapsed_seconds: elapsed,
        remaining_seconds: remaining,
        enabled,
        expired,
        phase: phaseFor(remaining, { ...state, enabled, expired }, running),
      };
    }
    case "RESET": {
      const limit = action.limit_seconds ?? state.limit_seconds;
      const enabled = action.enabled ?? state.enabled;
      return createTimerState(limit, enabled);
    }
  }
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

import { describe, expect, it } from "vitest";
import { createTimerState, formatClock, timerReducer } from "@/lib/timer";

describe("timer state transitions", () => {
  it("starts with 7:00 for email and 10:00 for discussion phases", () => {
    const email = createTimerState(420, true);
    expect(email.remaining_seconds).toBe(420);
    expect(email.phase).toBe("idle");
    expect(formatClock(email.remaining_seconds)).toBe("7:00");

    const discussion = createTimerState(600, true);
    expect(formatClock(discussion.remaining_seconds)).toBe("10:00");
  });

  it("turns amber at 60 seconds left and expired (red) at 0", () => {
    const started = timerReducer(createTimerState(420, true), { type: "START" });
    expect(started.phase).toBe("running");

    const at61 = timerReducer(started, {
      type: "TICK", now: 500_000, started_at: 500_000 - 359_000,
    });
    expect(at61.remaining_seconds).toBe(61);
    expect(at61.phase).toBe("running");

    const at60 = timerReducer(started, {
      type: "TICK", now: 500_000, started_at: 500_000 - 360_000,
    });
    expect(at60.remaining_seconds).toBe(60);
    expect(at60.phase).toBe("amber");
    expect(at60.expired).toBe(false);

    const atZero = timerReducer(started, {
      type: "TICK", now: 500_000, started_at: 500_000 - 420_000,
    });
    expect(atZero.remaining_seconds).toBe(0);
    expect(atZero.phase).toBe("expired");
    expect(atZero.expired).toBe(true);
  });

  it("never blocks submission: expired state remains valid and elapsed keeps counting", () => {
    const started = timerReducer(createTimerState(600, true), { type: "START" });
    const overtime = timerReducer(started, {
      type: "TICK", now: 1_000_000, started_at: 1_000_000 - 650_000,
    });
    expect(overtime.expired).toBe(true);
    expect(overtime.elapsed_seconds).toBe(650);
    expect(overtime.remaining_seconds).toBe(0);
  });

  it("supports disabling and re-enabling the timer", () => {
    const untimed = timerReducer(createTimerState(420, true), { type: "TOGGLE_TIMER", enabled: false });
    expect(untimed.enabled).toBe(false);
    expect(untimed.phase).toBe("paused");
    const back = timerReducer(untimed, { type: "TOGGLE_TIMER", enabled: true });
    expect(back.enabled).toBe(true);
    expect(back.phase).toBe("idle");
  });
});

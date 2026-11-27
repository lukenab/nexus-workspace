import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFocusLog } from "@/stores/focus-store";
import { usePomodoro } from "@/stores/pomodoro-store";

/** Wednesday 25 Nov 2026, 12:00 in Asia/Saigon (05:00 UTC). */
const NOON = new Date("2026-11-25T05:00:00Z").getTime();
const MIN = 60_000;
const log = () => useFocusLog.getState();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOON);
  useFocusLog.setState({ minutes: {}, carry: 0, openSince: null, syncedFor: null, remote: false });
  usePomodoro.setState({ preset: "25", phase: "focus", running: false, endAt: 0, remain: null, started: false });
});
afterEach(() => vi.useRealTimers());

describe("counting focus time", () => {
  it("adds the whole minutes between start and stop to the day, and keeps the seconds for next time", () => {
    log().start(NOON);
    log().stop(NOON + 10 * MIN + 40_000);
    expect(log().minutes).toEqual({ "2026-11-25": 10 });
    expect(log().carry).toBe(40);
    log().start(NOON + 20 * MIN);
    log().stop(NOON + 20 * MIN + 30_000); // 40 + 30 s = one more minute
    expect(log().minutes["2026-11-25"]).toBe(11);
    expect(log().carry).toBe(10);
  });
  it("does nothing when it was not started, and does not restart a session that is open", () => {
    log().stop(NOON + 5 * MIN);
    expect(log().minutes).toEqual({});
    log().start(NOON);
    log().start(NOON + 3 * MIN); // still the same session
    log().stop(NOON + 5 * MIN);
    expect(log().minutes["2026-11-25"]).toBe(5);
  });
  it("ends a session that ran out at its own end, not when the tab came back", () => {
    log().start(NOON);
    log().stop(NOON + 5 * 3600_000, NOON + 25 * MIN);
    expect(log().minutes["2026-11-25"]).toBe(25);
  });
  it("never counts one session for more than four hours", () => {
    log().start(NOON);
    log().stop(NOON + 20 * 3600_000);
    expect(log().minutes["2026-11-25"]).toBe(240);
  });
  it("puts the minutes on the habit day: before 04:00 it is still yesterday", () => {
    const late = new Date("2026-11-25T20:30:00Z").getTime(); // 03:30 on the 26th in Saigon
    log().start(late);
    log().stop(late + 20 * MIN);
    expect(log().minutes).toEqual({ "2026-11-25": 20 });
  });
  it("adds to what the day already has, never more than 24 hours", () => {
    useFocusLog.setState({ minutes: { "2026-11-25": 1430 } });
    log().start(NOON);
    log().stop(NOON + 30 * MIN);
    expect(log().minutes["2026-11-25"]).toBe(1440);
  });
});

describe("the Pomodoro timer feeds it", () => {
  it("counts the time a focus phase ran when it is paused", () => {
    usePomodoro.getState().toggle(); // start
    vi.setSystemTime(NOON + 12 * MIN);
    usePomodoro.getState().toggle(); // pause
    expect(log().minutes["2026-11-25"]).toBe(12);
    expect(log().openSince).toBeNull();
  });
  it("counts a pause and a resume as two sessions of one phase", () => {
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 5 * MIN);
    usePomodoro.getState().toggle(); // pause: 5 min
    vi.setSystemTime(NOON + 15 * MIN);
    usePomodoro.getState().toggle(); // resume
    vi.setSystemTime(NOON + 18 * MIN);
    usePomodoro.getState().toggle(); // pause: 3 more
    expect(log().minutes["2026-11-25"]).toBe(8);
  });
  it("counts the whole phase when it runs out, starts a new session for the next focus phase and not for a break", () => {
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 25 * MIN + 1000);
    usePomodoro.getState().tick(); // focus ran out → break
    expect(log().minutes["2026-11-25"]).toBe(25);
    expect(usePomodoro.getState().phase).toBe("short");
    expect(log().openSince).toBeNull();
    vi.setSystemTime(NOON + 25 * MIN + 5 * MIN + 2000);
    usePomodoro.getState().tick(); // the break ran out → focus again
    expect(usePomodoro.getState().phase).toBe("focus");
    expect(log().openSince).not.toBeNull();
    expect(log().minutes["2026-11-25"]).toBe(25); // a break is never counted
  });
  it("counts what a phase that ran out while the tab was closed was worth, not the time it was closed", () => {
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 3 * 3600_000); // back after three hours
    usePomodoro.getState().tick();
    expect(log().minutes["2026-11-25"]).toBe(25);
  });
  it("counts the time of a running focus phase when the timer is reset or its method changes, and nothing for a pause that was already counted", () => {
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 10 * MIN);
    usePomodoro.getState().reset();
    expect(log().minutes["2026-11-25"]).toBe(10);
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 20 * MIN);
    usePomodoro.getState().setPreset("50");
    expect(log().minutes["2026-11-25"]).toBe(20);
    usePomodoro.getState().reset(); // already stopped: adds nothing
    expect(log().minutes["2026-11-25"]).toBe(20);
  });
  it("does not count a break that is paused", () => {
    usePomodoro.setState({ phase: "short", running: false, started: true, remain: 5 * MIN });
    usePomodoro.getState().toggle();
    vi.setSystemTime(NOON + 3 * MIN);
    usePomodoro.getState().toggle();
    expect(log().minutes).toEqual({});
  });
});

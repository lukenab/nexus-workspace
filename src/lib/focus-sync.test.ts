import { describe, expect, it } from "vitest";
import { diffMinutes, mergeMinutes, minutesFromRows } from "@/lib/focus-sync";

describe("minutes of focus on the server and in the browser", () => {
  it("turns rows into a day → minutes map", () => {
    expect(minutesFromRows([{ day: "2026-11-25", minutes: 30 }, { day: "2026-11-26", minutes: 45 }])).toEqual({ "2026-11-25": 30, "2026-11-26": 45 });
  });
});

describe("what to send", () => {
  it("sends the days that differ from what the server holds, oldest first, and nothing when they agree", () => {
    expect(diffMinutes({ "2026-11-25": 30 }, { "2026-11-26": 10, "2026-11-25": 50 })).toEqual([{ day: "2026-11-25", minutes: 50 }, { day: "2026-11-26", minutes: 10 }]);
    expect(diffMinutes({ "2026-11-25": 30 }, { "2026-11-25": 30 })).toEqual([]);
    expect(diffMinutes({}, {})).toEqual([]);
  });
  it("does not treat a day the browser dropped as a change", () => {
    expect(diffMinutes({ "2026-10-01": 20, "2026-11-25": 30 }, { "2026-11-25": 30 })).toEqual([]);
  });
});

describe("meeting the server again", () => {
  it("adds what this browser focused since the base to what the server holds (two browsers)", () => {
    const base = { "2026-11-25": 30 };
    const local = { "2026-11-25": 50 }; // +20 here
    const server = { "2026-11-25": 45 }; // +15 elsewhere
    expect(mergeMinutes(base, local, server)).toEqual({ "2026-11-25": 65 });
  });
  it("keeps the server's days where nothing changed here, and adds a day made here", () => {
    expect(mergeMinutes({ "2026-11-25": 30 }, { "2026-11-25": 30, "2026-11-26": 12 }, { "2026-11-25": 45, "2026-11-24": 60 })).toEqual({ "2026-11-25": 45, "2026-11-24": 60, "2026-11-26": 12 });
  });
  it("trusts the server for a day it has when there is no base, but keeps a day only this browser has", () => {
    expect(mergeMinutes({}, { "2026-11-25": 99, "2026-11-26": 10 }, { "2026-11-25": 30 })).toEqual({ "2026-11-25": 30, "2026-11-26": 10 });
  });
  it("never goes above 24 hours or below nothing", () => {
    expect(mergeMinutes({ "2026-11-25": 0 }, { "2026-11-25": 1000 }, { "2026-11-25": 900 })["2026-11-25"]).toBe(1440);
    expect(mergeMinutes({ "2026-11-25": 50 }, { "2026-11-25": 0 }, { "2026-11-25": 30 })).toEqual({});
  });
});

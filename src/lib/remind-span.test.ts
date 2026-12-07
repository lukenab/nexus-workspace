import { describe, expect, it } from "vitest";
import { beforeText, checkSpan, maxOf, REMIND_MAX_MIN, spanText, splitMinutes, stepSpan, toMinutes } from "@/lib/remind-span";

describe("minutes and the words for them", () => {
  it("says a count of minutes in the biggest unit that divides it", () => {
    expect(splitMinutes(45)).toEqual({ n: 45, unit: "minute" });
    expect(splitMinutes(90)).toEqual({ n: 90, unit: "minute" });
    expect(splitMinutes(120)).toEqual({ n: 2, unit: "hour" });
    expect(splitMinutes(1440)).toEqual({ n: 1, unit: "day" });
    expect(splitMinutes(2880)).toEqual({ n: 2, unit: "day" });
    expect(splitMinutes(1500)).toEqual({ n: 25, unit: "hour" });
    expect(splitMinutes(0)).toEqual({ n: 0, unit: "minute" });
  });
  it("spanText and beforeText", () => {
    expect(spanText(0)).toBe("Đúng giờ");
    expect(spanText(15)).toBe("15 phút");
    expect(spanText(60)).toBe("1 giờ");
    expect(spanText(180)).toBe("3 giờ");
    expect(spanText(10_080)).toBe("7 ngày");
    expect(beforeText(0)).toBe("Đúng giờ");
    expect(beforeText(120)).toBe("2 giờ trước");
    expect(beforeText(1440)).toBe("1 ngày trước");
  });
  it("toMinutes and splitMinutes agree", () => {
    for (const m of [1, 5, 59, 60, 61, 120, 1440, 1441, 10_080]) {
      const { n, unit } = splitMinutes(m);
      expect(toMinutes(n, unit)).toBe(m);
    }
  });
});

describe("checkSpan", () => {
  it("takes a whole number of a unit up to a week", () => {
    expect(checkSpan("45", "minute")).toEqual({ ok: true, minutes: 45 });
    expect(checkSpan(" 2 ", "hour")).toEqual({ ok: true, minutes: 120 });
    expect(checkSpan("1", "day")).toEqual({ ok: true, minutes: 1440 });
    expect(checkSpan("7", "day")).toEqual({ ok: true, minutes: REMIND_MAX_MIN });
    expect(checkSpan("10080", "minute")).toEqual({ ok: true, minutes: REMIND_MAX_MIN });
  });
  it("refuses more than a week", () => {
    expect(checkSpan("8", "day")).toEqual({ ok: false, error: "max" });
    expect(checkSpan("169", "hour")).toEqual({ ok: false, error: "max" });
    expect(checkSpan("10081", "minute")).toEqual({ ok: false, error: "max" });
  });
  it("refuses nothing, zero, decimals, signs and words", () => {
    expect(checkSpan("", "minute")).toEqual({ ok: false, error: "empty" });
    expect(checkSpan("  ", "hour")).toEqual({ ok: false, error: "empty" });
    expect(checkSpan("0", "minute")).toEqual({ ok: false, error: "min" });
    expect(checkSpan("1.5", "hour")).toEqual({ ok: false, error: "whole" });
    expect(checkSpan("-5", "minute")).toEqual({ ok: false, error: "whole" });
    expect(checkSpan("1e3", "minute")).toEqual({ ok: false, error: "whole" });
    expect(checkSpan("hai", "hour")).toEqual({ ok: false, error: "whole" });
  });
});

describe("stepping the number", () => {
  it("goes up and down by one", () => {
    expect(stepSpan("15", "minute", 1)).toBe("16");
    expect(stepSpan("15", "minute", -1)).toBe("14");
    expect(stepSpan(" 2 ", "hour", 1)).toBe("3");
  });
  it("stops at 1 and at the most the unit allows", () => {
    expect(stepSpan("1", "minute", -1)).toBe("1");
    expect(stepSpan("7", "day", 1)).toBe("7");
    expect(stepSpan("168", "hour", 1)).toBe("168");
    expect(stepSpan("10080", "minute", 1)).toBe("10080");
    expect([maxOf("minute"), maxOf("hour"), maxOf("day")]).toEqual([10080, 168, 7]);
  });
  it("pulls a number that is too big for the unit back in, and starts from 1 when nothing usable is typed", () => {
    expect(stepSpan("30", "day", -1)).toBe("7");
    expect(stepSpan("", "hour", 1)).toBe("1");
    expect(stepSpan("1.5", "hour", -1)).toBe("1");
    expect(stepSpan("abc", "day", 1)).toBe("1");
  });
});

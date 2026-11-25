import { describe, expect, it } from "vitest";
import { HABIT_COLORS } from "@/config/habits";
import { lastSyncLabel, senderColor, senderInitial } from "@/lib/gmail";

const NOW = Date.parse("2026-11-25T05:00:00Z");
const ago = (ms: number) => NOW - ms;

describe("lastSyncLabel", () => {
  it("reads like a person would say it", () => {
    expect(lastSyncLabel(0, NOW)).toBe("Chưa cập nhật");
    expect(lastSyncLabel(ago(20_000), NOW)).toBe("Vừa xong");
    expect(lastSyncLabel(ago(5 * 60_000), NOW)).toBe("5 phút trước");
    expect(lastSyncLabel(ago(3 * 3_600_000), NOW)).toBe("3 giờ trước");
    expect(lastSyncLabel(ago(50 * 3_600_000), NOW)).toBe("2 ngày trước");
  });
});

describe("sender avatar", () => {
  it("uses the first letter in capitals", () => {
    expect(senderInitial("giảng viên SDN302")).toBe("G");
    expect(senderInitial("  neon")).toBe("N");
    expect(senderInitial("")).toBe("?");
  });
  it("picks a habit color from the number of the email, always the same one", () => {
    expect(senderColor("g1")).toBe(HABIT_COLORS[1]);
    expect(senderColor("g7")).toBe(HABIT_COLORS[1]);
    expect(senderColor("g12")).toBe(HABIT_COLORS[0]);
    expect(senderColor("x")).toBe(HABIT_COLORS[0]);
  });
});

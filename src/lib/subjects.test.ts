import { describe, expect, it } from "vitest";
import { SUBJECT_PALETTE } from "@/config/subjects";
import { checkSubjectName, contrast, cycleColor, isPaletteColor, nextSubjectColor, normalizeSubjectName, pillColors, subjectById } from "@/lib/subjects";
import type { Subject } from "@/types/subjects";

const subject = (id: string, name: string, archivedAt: string | null = null): Subject => ({ id, name, color: SUBJECT_PALETTE[0], archivedAt, createdAt: "2026-11-01T00:00:00Z" });

describe("names", () => {
  it("trims and collapses spaces", () => {
    expect(normalizeSubjectName("  Toán   rời  rạc ")).toBe("Toán rời rạc");
  });
  it("accepts a good name and returns it normalised", () => {
    expect(checkSubjectName("  SWD392 ", [])).toEqual({ ok: true, name: "SWD392" });
  });
  it("refuses an empty name", () => {
    expect(checkSubjectName("   ", [])).toMatchObject({ ok: false, error: "Hãy nhập tên môn." });
  });
  it("refuses more than 30 characters (counting letters, not bytes)", () => {
    expect(checkSubjectName("a".repeat(30), []).ok).toBe(true);
    expect(checkSubjectName("a".repeat(31), []).ok).toBe(false);
    expect(checkSubjectName("Đ".repeat(30), []).ok).toBe(true);
  });
  it("refuses a duplicate ignoring case and accents composition, archived ones included", () => {
    const list = [subject("1", "Tiếng Anh"), subject("2", "Cũ", "2026-11-02T00:00:00Z")];
    expect(checkSubjectName("tiếng anh", list)).toMatchObject({ ok: false, error: "Đã có môn trùng tên." });
    expect(checkSubjectName("TIẾNG   ANH", list).ok).toBe(false);
    expect(checkSubjectName("cũ", list).ok).toBe(false);
    expect(checkSubjectName("Tiếng Anh 2", list).ok).toBe(true);
  });
  it("lets a subject keep its own name when it is renamed", () => {
    const list = [subject("1", "Tiếng Anh")];
    expect(checkSubjectName("tiếng anh", list, "1")).toEqual({ ok: true, name: "tiếng anh" });
  });
  it("reserves “Cá nhân”, the label of no subject", () => {
    expect(checkSubjectName("cá nhân", []).ok).toBe(false);
  });
});

describe("colors", () => {
  it("takes the palette in turn for new subjects, and wraps", () => {
    expect(nextSubjectColor(0)).toBe(SUBJECT_PALETTE[0]);
    expect(nextSubjectColor(8)).toBe(SUBJECT_PALETTE[0]);
    expect(nextSubjectColor(9)).toBe(SUBJECT_PALETTE[1]);
  });
  it("cycles to the next color, and back to the first after the last", () => {
    expect(cycleColor(SUBJECT_PALETTE[0])).toBe(SUBJECT_PALETTE[1]);
    expect(cycleColor(SUBJECT_PALETTE[7])).toBe(SUBJECT_PALETTE[0]);
    expect(cycleColor("#123456")).toBe(SUBJECT_PALETTE[0]);
  });
  it("only knows the palette", () => {
    expect(isPaletteColor("#7a56c4")).toBe(true);
    expect(isPaletteColor("#000000")).toBe(false);
  });
  it("makes a pill readable (4.5:1) for every palette color", () => {
    for (const color of SUBJECT_PALETTE) {
      const { bg, fg } = pillColors(color);
      expect(contrast(fg, bg), `${color} → ${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("keeps the subject's own color for the text when it already reads well", () => {
    const { fg } = pillColors("#1f6f78");
    expect(fg).toBe("#1f6f78");
  });
  it("measures contrast the standard way", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 0);
    expect(contrast("#777777", "#777777")).toBeCloseTo(1, 5);
  });
});

describe("lookup", () => {
  it("finds a subject by id, and gives null for none or a missing id", () => {
    const list = [subject("1", "A")];
    expect(subjectById(list, "1")?.name).toBe("A");
    expect(subjectById(list, null)).toBeNull();
    expect(subjectById(list, "gone")).toBeNull();
  });
});

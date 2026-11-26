import { describe, expect, it } from "vitest";
import { formatEdited } from "@/lib/note-edited";

describe("the last-edited text of a note from the server", () => {
  const now = new Date(2026, 10, 26, 15, 0, 0); // 26 Nov 2026, 15:00 local time
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it("says 'Vừa xong' for the last two minutes, and for a clock that is a little ahead", () => {
    expect(formatEdited(ago(30_000), now)).toBe("Vừa xong");
    expect(formatEdited(ago(-5_000), now)).toBe("Vừa xong");
  });
  it("says 'Hôm nay' for the rest of the day and 'Hôm qua' for the day before, by calendar day", () => {
    expect(formatEdited(ago(3 * 3_600_000), now)).toBe("Hôm nay");
    expect(formatEdited(new Date(2026, 10, 25, 23, 59).toISOString(), now)).toBe("Hôm qua");
    expect(formatEdited(new Date(2026, 10, 26, 0, 1).toISOString(), now)).toBe("Hôm nay");
  });
  it("counts days up to six, then shows the date", () => {
    expect(formatEdited(new Date(2026, 10, 23, 10).toISOString(), now)).toBe("3 ngày trước");
    expect(formatEdited(new Date(2026, 10, 20, 10).toISOString(), now)).toBe("6 ngày trước");
    expect(formatEdited(new Date(2026, 10, 19, 10).toISOString(), now)).toBe("19/11/2026");
    expect(formatEdited(new Date(2025, 0, 5, 10).toISOString(), now)).toBe("05/01/2025");
  });
  it("is empty for a time that is not a time", () => {
    expect(formatEdited("not a date", now)).toBe("");
  });
});

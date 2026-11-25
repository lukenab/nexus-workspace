import { describe, expect, it } from "vitest";
import { greetingPart } from "@/lib/greeting";

describe("greetingPart", () => {
  it("switches at 11h, 13h and 18h", () => {
    expect([0, 10, 11, 12, 13, 17, 18, 23].map(greetingPart)).toEqual([
      "buổi sáng",
      "buổi sáng",
      "buổi trưa",
      "buổi trưa",
      "buổi chiều",
      "buổi chiều",
      "buổi tối",
      "buổi tối",
    ]);
  });
});

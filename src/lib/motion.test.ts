import { describe, expect, it } from "vitest";
import { isWeakDevice } from "@/lib/motion";

describe("isWeakDevice", () => {
  it("is true for 4 cores or fewer, 4 GB of memory or less, or a browser that asks to save data", () => {
    expect(isWeakDevice({ hardwareConcurrency: 4 })).toBe(true);
    expect(isWeakDevice({ hardwareConcurrency: 8, deviceMemory: 4 })).toBe(true);
    expect(isWeakDevice({ hardwareConcurrency: 12, deviceMemory: 8, connection: { saveData: true } })).toBe(true);
  });
  it("is false for a device with more than that, and when the browser says nothing", () => {
    expect(isWeakDevice({ hardwareConcurrency: 8, deviceMemory: 8 })).toBe(false);
    expect(isWeakDevice({ hardwareConcurrency: 6 })).toBe(false);
    expect(isWeakDevice({})).toBe(false);
  });
});

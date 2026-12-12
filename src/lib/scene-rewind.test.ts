import { afterEach, describe, expect, it, vi } from "vitest";
import { rewindPaused } from "@/lib/scene-rewind";

type Fake = { effect: { target: { state: string } | null } | null; currentTime: number };
const animation = (state: string | null, time = 5000): Fake => ({ effect: state === null ? null : { target: { state } }, currentTime: time });
const root = (animations: Fake[]) => ({ getAnimations: vi.fn(() => animations) }) as unknown as Pick<Element, "getAnimations">;

afterEach(() => vi.unstubAllGlobals());

describe("rewindPaused", () => {
  it("puts the animations that are paused back at their start, and leaves the ones that go on", () => {
    vi.stubGlobal("getComputedStyle", (t: { state: string }) => ({ animationPlayState: t.state }));
    const stopped = animation("paused", 41_000);
    const going = animation("running", 41_000);
    expect(rewindPaused(root([stopped, going]))).toBe(1);
    expect(stopped.currentTime).toBe(0);
    expect(going.currentTime).toBe(41_000);
  });
  it("looks at the animations of the whole subtree, and skips one that has no element", () => {
    vi.stubGlobal("getComputedStyle", (t: { state: string }) => ({ animationPlayState: t.state }));
    const r = root([animation(null), animation("paused")]);
    expect(rewindPaused(r)).toBe(1);
    expect(r.getAnimations).toHaveBeenCalledWith({ subtree: true });
  });
  it("does nothing when nothing is paused", () => {
    vi.stubGlobal("getComputedStyle", () => ({ animationPlayState: "running" }));
    expect(rewindPaused(root([animation("x"), animation("y")]))).toBe(0);
  });
});

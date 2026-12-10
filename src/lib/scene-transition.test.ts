import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-dom", () => ({ flushSync: (fn: () => void) => fn() }));

import { TRANSITION_ATTR, withTransition } from "@/lib/scene-transition";

type FakeDoc = { visibilityState: string; startViewTransition?: (cb: () => void) => unknown; documentElement: { attrs: Set<string>; setAttribute: (n: string, v: string) => void; removeAttribute: (n: string) => void } };
let doc: FakeDoc;
let calm = false;

beforeEach(() => {
  const attrs = new Set<string>();
  doc = { visibilityState: "visible", documentElement: { attrs, setAttribute: (n) => void attrs.add(n), removeAttribute: (n) => void attrs.delete(n) } };
  calm = false;
  vi.stubGlobal("document", doc);
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce") ? calm : false }));
});
afterEach(() => vi.unstubAllGlobals());

describe("withTransition", () => {
  it("just runs the change where the browser has no View Transitions", () => {
    const update = vi.fn();
    withTransition(update);
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("hands the change to the browser, which runs it between the picture of the old page and the picture of the new one", () => {
    const update = vi.fn();
    let callback: (() => void) | undefined;
    doc.startViewTransition = vi.fn((cb: () => void) => {
      callback = cb;
      return { finished: Promise.resolve() };
    });
    withTransition(update);
    expect(doc.startViewTransition).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled(); // not before the old picture is taken
    callback!();
    expect(update).toHaveBeenCalledTimes(1);
  });
  it("runs the change at once, with no transition, when the person asked for less motion", () => {
    calm = true;
    doc.startViewTransition = vi.fn();
    const update = vi.fn();
    withTransition(update);
    expect(update).toHaveBeenCalledTimes(1);
    expect(doc.startViewTransition).not.toHaveBeenCalled();
  });
  it("runs the change at once when the tab is hidden (a transition would never be seen)", () => {
    doc.visibilityState = "hidden";
    doc.startViewTransition = vi.fn();
    const update = vi.fn();
    withTransition(update);
    expect(update).toHaveBeenCalledTimes(1);
    expect(doc.startViewTransition).not.toHaveBeenCalled();
  });

  describe("the mark on <html> while a transition runs (the lights of Hồ Gươm change at once then)", () => {
    const flush = () => new Promise((r) => setTimeout(r, 0));
    it("is there from the start of the transition until it is over", async () => {
      let finish!: () => void;
      doc.startViewTransition = vi.fn(() => ({ finished: new Promise<void>((r) => (finish = r)) }));
      withTransition(vi.fn());
      expect(doc.documentElement.attrs.has(TRANSITION_ATTR)).toBe(true);
      finish();
      await flush();
      expect(doc.documentElement.attrs.has(TRANSITION_ATTR)).toBe(false);
    });
    it("goes too when the browser skips the transition (its `finished` is rejected)", async () => {
      doc.startViewTransition = vi.fn(() => ({ finished: Promise.reject(new Error("skipped")) }));
      withTransition(vi.fn());
      await flush();
      expect(doc.documentElement.attrs.has(TRANSITION_ATTR)).toBe(false);
    });
    it("stays until the last of two overlapping transitions is over", async () => {
      const finishers: (() => void)[] = [];
      doc.startViewTransition = vi.fn(() => ({ finished: new Promise<void>((r) => finishers.push(r)) }));
      withTransition(vi.fn());
      withTransition(vi.fn());
      finishers[0]();
      await flush();
      expect(doc.documentElement.attrs.has(TRANSITION_ATTR)).toBe(true);
      finishers[1]();
      await flush();
      expect(doc.documentElement.attrs.has(TRANSITION_ATTR)).toBe(false);
    });
    it("is never set when there is no transition, and the change is still made if the browser throws", () => {
      withTransition(vi.fn());
      expect(doc.documentElement.attrs.size).toBe(0);
      doc.startViewTransition = vi.fn(() => {
        throw new Error("no");
      });
      const update = vi.fn();
      withTransition(update);
      expect(update).toHaveBeenCalledTimes(1);
      expect(doc.documentElement.attrs.size).toBe(0);
    });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-dom", () => ({ flushSync: (fn: () => void) => fn() }));

import { withTransition } from "@/lib/scene-transition";

type FakeDoc = { visibilityState: string; startViewTransition?: (cb: () => void) => unknown };
let doc: FakeDoc;
let calm = false;

beforeEach(() => {
  doc = { visibilityState: "visible" };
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
});

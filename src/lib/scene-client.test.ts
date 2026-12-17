import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadSceneMarkup, peekSceneMarkup, preloadScenes, resetSceneClient, writeSceneCookie } from "@/lib/scene-client";

const svgResponse = (body = "<svg>x</svg>", ok = true) => ({ ok, text: async () => body });
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  resetSceneClient();
  fetchMock = vi.fn(async () => svgResponse());
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("window", {});
  vi.stubGlobal("document", { cookie: "" });
});
afterEach(() => vi.unstubAllGlobals());

describe("loading a scene", () => {
  it("asks for a scene once, however many times it is asked for, and keeps what came", async () => {
    expect(peekSceneMarkup("hoguom")).toBeUndefined();
    const [a, b] = await Promise.all([loadSceneMarkup("hoguom"), loadSceneMarkup("hoguom")]);
    expect(a).toBe("<svg>x</svg>");
    expect(b).toBe(a);
    await loadSceneMarkup("hoguom");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/scene/hoguom", { credentials: "same-origin" });
    expect(peekSceneMarkup("hoguom")).toBe("<svg>x</svg>");
    expect(peekSceneMarkup("saigon")).toBeUndefined();
  });
  it("does not keep, and tries again after, an answer that is not a scene or an error", async () => {
    fetchMock.mockResolvedValueOnce(svgResponse("not found", false));
    await expect(loadSceneMarkup("saigon")).rejects.toThrow();
    expect(peekSceneMarkup("saigon")).toBeUndefined();
    fetchMock.mockResolvedValueOnce(svgResponse("<html>login</html>"));
    await expect(loadSceneMarkup("saigon")).rejects.toThrow();
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await expect(loadSceneMarkup("saigon")).rejects.toThrow();
    await expect(loadSceneMarkup("saigon")).resolves.toContain("<svg");
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(peekSceneMarkup("saigon")).toBeDefined();
  });
  it("preloads every scene in idle time, and does not ask again for one it has", async () => {
    vi.stubGlobal("window", { requestIdleCallback: (run: () => void) => run() });
    preloadScenes();
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock.mock.calls.map((c) => c[0]).sort()).toEqual(["/api/scene/hoguom", "/api/scene/saigon", "/api/scene/saigon-tidy"]);
    preloadScenes();
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("ignores a failure while preloading (choosing a scene asks again)", async () => {
    vi.stubGlobal("window", { requestIdleCallback: (run: () => void) => run() });
    fetchMock.mockRejectedValue(new Error("offline"));
    expect(() => preloadScenes()).not.toThrow();
    await new Promise((r) => setTimeout(r, 0));
  });
});

describe("the cookie that tells the server which scene to put in the page", () => {
  it("is written for a year, once, and not again while it says the same", () => {
    const doc = document as unknown as { cookie: string };
    const writes: string[] = [];
    Object.defineProperty(doc, "cookie", { configurable: true, get: () => "a=1; nx-scene=hoguom", set: (v: string) => void writes.push(v) });
    writeSceneCookie("hoguom");
    expect(writes).toEqual([]);
    writeSceneCookie("saigon");
    expect(writes).toEqual(["nx-scene=saigon; path=/; max-age=31536000; samesite=lax"]);
  });
  it("says saigon-tidy as it is, and not saigon (a cookie that only starts the same is another scene)", () => {
    const doc = document as unknown as { cookie: string };
    const writes: string[] = [];
    Object.defineProperty(doc, "cookie", { configurable: true, get: () => "nx-scene=saigon", set: (v: string) => void writes.push(v) });
    writeSceneCookie("saigon-tidy");
    expect(writes).toEqual(["nx-scene=saigon-tidy; path=/; max-age=31536000; samesite=lax"]);
  });
});

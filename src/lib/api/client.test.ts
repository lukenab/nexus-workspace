import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, apiFetch } from "@/lib/api/client";

afterEach(() => vi.unstubAllGlobals());
const answer = (status: number, body: unknown) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })));

describe("apiFetch", () => {
  it("returns the JSON of a good answer and sends JSON with the cookies", async () => {
    answer(200, { items: [1] });
    expect(await apiFetch("/api/x", { method: "POST", body: { a: 1 } })).toEqual({ items: [1] });
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe("/api/x");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin", body: '{"a":1}', headers: { "Content-Type": "application/json" } });
  });
  it("accepts an answer with no content", async () => {
    answer(204, undefined);
    expect(await apiFetch("/api/x", { method: "DELETE" })).toBeUndefined();
  });
  it("throws the server's own message and fields for an error", async () => {
    answer(422, { error: { code: "validation", message: "Dữ liệu chưa hợp lệ.", fields: { title: "bad" } } });
    await expect(apiFetch("/api/x")).rejects.toMatchObject({ name: "ApiClientError", status: 422, code: "validation", message: "Dữ liệu chưa hợp lệ.", fields: { title: "bad" } });
  });
  it("throws a generic Vietnamese error when the answer is not our shape", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>502</html>", { status: 502 })));
    await expect(apiFetch("/api/x")).rejects.toMatchObject({ status: 502, code: "internal", message: "Có lỗi xảy ra. Hãy thử lại sau." });
  });
  it("says so when nothing answers", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("Failed to fetch"); }));
    const error = await apiFetch("/api/x").catch((e) => e);
    expect(error).toBeInstanceOf(ApiClientError);
    expect(error).toMatchObject({ status: 0, code: "network" });
  });
  it("lets an aborted request stay an abort", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("aborted", "AbortError"); }));
    await expect(apiFetch("/api/x")).rejects.toMatchObject({ name: "AbortError" });
  });
});

import { describe, expect, it, vi } from "vitest";
import { GeminiProvider } from "@/lib/ai/gemini";
import { AiProviderError, type AiRequest } from "@/lib/ai/types";

const req: AiRequest = { task: "deck", system: "SYS", prompt: "PROMPT", file: { mime: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) }, schema: { type: "OBJECT" }, maxOutputTokens: 1000 };
const ok = (text: string, usage: Record<string, number> = { promptTokenCount: 100, candidatesTokenCount: 40, thoughtsTokenCount: 10 }, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP", ...extra }], usageMetadata: usage }), { status: 200 });
const make = (fetchImpl: typeof fetch) => new GeminiProvider({ apiKey: "KEY", model: "gemini-test", fetchImpl, sleep: async () => {} });
const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(AiProviderError);
    return (e as AiProviderError).code;
  }
  return "no error";
};

describe("the request to Gemini", () => {
  it("goes to the model with the key in a header, the file inline as base64, the answer forced to JSON of the shape, and nothing in the address but the model", async () => {
    const fetchImpl = vi.fn(async () => ok('{"a":1}'));
    await make(fetchImpl as unknown as typeof fetch).generate(req);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("KEY");
    expect(url).not.toContain("KEY");
    const body = JSON.parse(init.body as string);
    expect(body.system_instruction.parts[0].text).toBe("SYS");
    expect(body.contents[0].parts[0]).toEqual({ inline_data: { mime_type: "application/pdf", data: Buffer.from([37, 80, 68, 70]).toString("base64") } });
    expect(body.contents[0].parts[1]).toEqual({ text: "PROMPT" });
    expect(body.generationConfig).toMatchObject({ response_mime_type: "application/json", response_schema: { type: "OBJECT" }, max_output_tokens: 1000 });
  });
  it("sends no file for a request without one", async () => {
    const fetchImpl = vi.fn(async () => ok("{}"));
    await make(fetchImpl as unknown as typeof fetch).generate({ ...req, file: undefined });
    const body = JSON.parse(((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].body as string));
    expect(body.contents[0].parts).toEqual([{ text: "PROMPT" }]);
  });
});

describe("the answer", () => {
  it("is the parsed JSON, with the tokens it took (thinking counts as output)", async () => {
    const r = await make((async () => ok('{"title":"T","items":[]}')) as unknown as typeof fetch).generate(req);
    expect(r.json).toEqual({ title: "T", items: [] });
    expect(r.tokens).toEqual({ in: 100, out: 50 });
  });
  it("is 'blocked' when the prompt or the answer was refused, with the tokens that were used", async () => {
    const promptBlocked = async () => new Response(JSON.stringify({ promptFeedback: { blockReason: "SAFETY" }, usageMetadata: { promptTokenCount: 7 } }), { status: 200 });
    expect(await code(make(promptBlocked as unknown as typeof fetch).generate(req))).toBe("blocked");
    const answerBlocked = async () => ok("", { promptTokenCount: 5 }, { finishReason: "SAFETY" });
    expect(await code(make(answerBlocked as unknown as typeof fetch).generate(req))).toBe("blocked");
    try {
      await make(promptBlocked as unknown as typeof fetch).generate(req);
    } catch (e) {
      expect((e as AiProviderError).tokens).toEqual({ in: 7, out: 0 });
    }
  });
  it("is 'failed' when the text is not JSON (cut off at the token limit) or there is no answer at all", async () => {
    expect(await code(make((async () => ok('{"items":[{"q":"x')) as unknown as typeof fetch).generate(req))).toBe("failed");
    expect(await code(make((async () => new Response(JSON.stringify({ candidates: [] }), { status: 200 })) as unknown as typeof fetch).generate(req))).toBe("failed");
    expect(await code(make((async () => new Response("not json", { status: 200 })) as unknown as typeof fetch).generate(req))).toBe("failed");
  });
});

describe("when the service is not happy", () => {
  it("tries once more when it is busy, and gives up after the second", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(ok("{}"));
    expect((await make(fetchImpl as unknown as typeof fetch).generate(req)).json).toEqual({});
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const always = vi.fn(async () => new Response("", { status: 429 }));
    expect(await code(make(always as unknown as typeof fetch).generate(req))).toBe("busy");
    expect(always).toHaveBeenCalledTimes(2);
  });
  it("tries once more after a network error or a timeout", async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new TypeError("fetch failed")).mockResolvedValueOnce(ok("{}"));
    expect((await make(fetchImpl as unknown as typeof fetch).generate(req)).json).toEqual({});
    expect(await code(make((async () => Promise.reject(new TypeError("down"))) as unknown as typeof fetch).generate(req))).toBe("busy");
  });
  it("does not try again for what will not change: unreadable (400), out of balance (402), the key (401, 403)", async () => {
    for (const [status, expected] of [[400, "unreadable"], [402, "budget"], [401, "failed"], [403, "failed"], [404, "failed"]] as const) {
      const fetchImpl = vi.fn(async () => new Response("", { status }));
      expect(await code(make(fetchImpl as unknown as typeof fetch).generate(req))).toBe(expected);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });
});

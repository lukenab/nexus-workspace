import { AI_RETRY_AFTER_MS, AI_TIMEOUT_MS } from "@/config/ai";
import { captureError } from "@/lib/observability";
import { AiProviderError, type AiProvider, type AiRequest, type AiResponse } from "@/lib/ai/types";

/**
 * Google's Gemini API (generateContent over REST). The key goes in a header; the document goes inside the request as base64; the
 * answer is forced to be JSON of the given shape. Only the numbers of tokens and a code are ever kept from a call: nothing of the
 * document or of the answer is logged. A busy service (429, 5xx, a timeout) is tried once more.
 *
 * Use a key of a project with billing switched on: on the free tier Google may use what is sent to improve its products.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);

type GeminiBody = {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
};

const BLOCKED = new Set(["SAFETY", "RECITATION", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "LANGUAGE"]);

const toBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  constructor(
    private readonly options: { apiKey: string; model: string; fetchImpl?: typeof fetch; sleep?: (ms: number) => Promise<void> },
  ) {}

  /** The body of the request. */
  buildBody(req: AiRequest) {
    const parts: Record<string, unknown>[] = [];
    if (req.file) parts.push({ inline_data: { mime_type: req.file.mime, data: toBase64(req.file.bytes) } });
    parts.push({ text: req.prompt });
    return {
      system_instruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        response_mime_type: "application/json",
        response_schema: req.schema,
        max_output_tokens: req.maxOutputTokens,
        temperature: req.task === "deck" ? 0.3 : 0.5,
      },
    };
  }

  private async call(req: AiRequest): Promise<Response> {
    const doFetch = this.options.fetchImpl ?? fetch;
    return doFetch(`${ENDPOINT}/${encodeURIComponent(this.options.model)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": this.options.apiKey },
      body: JSON.stringify(this.buildBody(req)),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  }

  async generate(req: AiRequest): Promise<AiResponse> {
    const sleep = this.options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    let res: Response | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        res = await this.call(req);
      } catch {
        res = null; // network error or timeout
      }
      if (res && !RETRY_STATUS.has(res.status)) break;
      if (attempt === 0) await sleep(AI_RETRY_AFTER_MS);
    }
    if (!res) throw new AiProviderError("busy");
    if (RETRY_STATUS.has(res.status)) throw new AiProviderError("busy");
    if (res.status === 402) throw new AiProviderError("budget");
    if (res.status === 400) throw new AiProviderError("unreadable");
    if (!res.ok) {
      // 401/403/404: the key, the model or the project is wrong: that is for the owner, not for the person
      captureError(new Error(`gemini http ${res.status}`), { where: "gemini" });
      throw new AiProviderError("failed");
    }

    let body: GeminiBody;
    try {
      body = (await res.json()) as GeminiBody;
    } catch {
      throw new AiProviderError("failed");
    }
    const u = body.usageMetadata ?? {};
    const tokens = { in: u.promptTokenCount ?? 0, out: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0) };
    if (body.promptFeedback?.blockReason) throw new AiProviderError("blocked", tokens);
    const candidate = body.candidates?.[0];
    if (!candidate) throw new AiProviderError("failed", tokens);
    if (candidate.finishReason && BLOCKED.has(candidate.finishReason)) throw new AiProviderError("blocked", tokens);

    const text = (candidate.content?.parts ?? []).map((p) => p.text ?? "").join("");
    try {
      return { json: JSON.parse(text), tokens };
    } catch {
      // cut off (MAX_TOKENS) or not JSON: nothing usable
      throw new AiProviderError("failed", tokens);
    }
  }
}

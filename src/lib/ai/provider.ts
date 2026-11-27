import { aiEnv } from "@/config/ai";
import { ApiError } from "@/lib/api/errors";
import { FakeProvider } from "@/lib/ai/fake-provider";
import { GeminiProvider } from "@/lib/ai/gemini";
import type { AiProvider } from "@/lib/ai/types";

export { AiProviderError } from "@/lib/ai/types";
export type { AiFile, AiProvider, AiRequest, AiResponse } from "@/lib/ai/types";

let override: AiProvider | null = null;
/** For tests: use this provider (null puts the configured one back). */
export const setAiProviderForTests = (provider: AiProvider | null) => void (override = provider);

export function getAiProvider(): AiProvider {
  if (override) return override;
  const env = aiEnv();
  if (env.provider === "fake") return new FakeProvider();
  if (!env.apiKey) throw new ApiError("unavailable", "Tính năng AI chưa được cấu hình.");
  return new GeminiProvider({ apiKey: env.apiKey, model: env.model });
}

/**
 * The AI service behind one small interface, so the rest of the app never knows which company answers. A request is a prompt (with
 * a file when a document is the source) and the shape the answer must have; the answer is the parsed JSON and the tokens it took.
 * The key is read here, on the server, and never leaves it.
 */
export type AiFile = { mime: string; bytes: Uint8Array };

export type AiRequest = {
  task: "deck" | "explain";
  system: string;
  prompt: string;
  file?: AiFile;
  /** The shape of the answer (the subset of OpenAPI that Gemini takes). */
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  /** What was asked, for the fake provider the tests use; a real service reads only the prompt. */
  meta?: { kind?: "cards" | "quiz"; count?: number };
};
export type AiResponse = { json: unknown; tokens: { in: number; out: number } };

/** Why a call failed, as a code the job keeps (see AI_ERRORS in config/ai.ts). Carries the tokens that were used, when the service said. */
export class AiProviderError extends Error {
  constructor(
    readonly code: "busy" | "blocked" | "unreadable" | "failed" | "budget",
    readonly tokens?: { in: number; out: number },
  ) {
    super(`ai provider: ${code}`);
    this.name = "AiProviderError";
  }
}

export interface AiProvider {
  readonly name: string;
  generate(req: AiRequest): Promise<AiResponse>;
}

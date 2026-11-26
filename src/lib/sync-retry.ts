import { ApiClientError } from "@/lib/api/client";

/** How long to wait before the second and third try when the server says "too fast" (429). */
export const RETRY_429_MS = 2_000;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A request, tried again (twice) when the server says "too fast". Anything else is thrown to the caller. */
export async function withRetry(run: () => Promise<void>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 429 && attempt < 2) {
        await sleep(RETRY_429_MS);
        continue;
      }
      throw error;
    }
  }
}

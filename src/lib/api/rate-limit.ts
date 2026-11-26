import { RATE_LIMITS, type RateBucket } from "@/config/api";
import { captureError } from "@/lib/observability";

export type LimitResult = { ok: boolean; limit: number; remaining: number; retryAfterSec: number };

/** Counts requests per key. Upstash Redis in production (shared by every instance); in memory when it is not set up. */
export interface LimitBackend {
  check(bucket: string, key: string, max: number, windowSec: number): Promise<LimitResult>;
}

/**
 * A sliding window kept in this process. Fine for development and tests, and a safety net when Upstash is not configured,
 * but each server instance counts for itself, so it limits less strictly on several instances.
 */
export class MemoryLimiter implements LimitBackend {
  private hits = new Map<string, number[]>();
  private sweeps = 0;
  constructor(private now: () => number = Date.now) {}

  async check(bucket: string, key: string, max: number, windowSec: number): Promise<LimitResult> {
    const now = this.now();
    const from = now - windowSec * 1000;
    const id = `${bucket}:${key}`;
    const recent = (this.hits.get(id) ?? []).filter((t) => t > from);
    if (recent.length >= max) {
      this.hits.set(id, recent);
      return { ok: false, limit: max, remaining: 0, retryAfterSec: Math.max(1, Math.ceil((recent[0] + windowSec * 1000 - now) / 1000)) };
    }
    recent.push(now);
    this.hits.set(id, recent);
    if (++this.sweeps % 500 === 0) this.sweep(now, windowSec);
    return { ok: true, limit: max, remaining: max - recent.length, retryAfterSec: 0 };
  }

  /** Forgets keys that have been quiet for a whole window, so the map does not grow forever. */
  private sweep(now: number, windowSec: number) {
    for (const [id, times] of this.hits) if (!times.length || times[times.length - 1] < now - windowSec * 1000) this.hits.delete(id);
  }
}

/** Upstash Redis through @upstash/ratelimit (sliding window). Loaded only when UPSTASH_REDIS_REST_URL and _TOKEN are set. */
class UpstashLimiter implements LimitBackend {
  private cache = new Map<string, { limit: (key: string) => Promise<{ success: boolean; limit: number; remaining: number; reset: number }> }>();

  async check(bucket: string, key: string, max: number, windowSec: number): Promise<LimitResult> {
    let limiter = this.cache.get(bucket);
    if (!limiter) {
      const [{ Ratelimit }, { Redis }] = await Promise.all([import("@upstash/ratelimit"), import("@upstash/redis")]);
      limiter = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(max, `${windowSec} s`), prefix: `nexus:${bucket}` });
      this.cache.set(bucket, limiter);
    }
    const r = await limiter.limit(key);
    return { ok: r.success, limit: r.limit, remaining: r.remaining, retryAfterSec: r.success ? 0 : Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)) };
  }
}

const globalForLimiter = globalThis as unknown as { __nexusLimiter?: LimitBackend };

export const upstashConfigured = (env: Record<string, string | undefined> = process.env) => Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN);

/** The shared backend (kept on globalThis so a dev hot reload does not reset the counts). */
export function getLimiter(): LimitBackend {
  globalForLimiter.__nexusLimiter ??= upstashConfigured() ? new UpstashLimiter() : new MemoryLimiter();
  return globalForLimiter.__nexusLimiter;
}

/**
 * One request against a bucket of config/api.ts RATE_LIMITS. If the limiter itself fails (Redis down), the request is let
 * through and the failure is reported: a broken counter must not take the whole app down.
 */
export async function checkLimit(bucket: RateBucket, key: string, backend: LimitBackend = getLimiter()): Promise<LimitResult> {
  const { max, windowSec } = RATE_LIMITS[bucket];
  try {
    return await backend.check(bucket, key, max, windowSec);
  } catch (error) {
    captureError(error, { where: `rate limit ${bucket}` });
    return { ok: true, limit: max, remaining: max, retryAfterSec: 0 };
  }
}

/** The caller's address for the routes that have no session (behind Vercel or a proxy the first X-Forwarded-For entry). */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip")?.trim() || "unknown";
}

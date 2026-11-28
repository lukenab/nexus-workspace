import { describe, expect, it } from "vitest";
import { RATE_LIMITS } from "@/config/api";
import { checkLimit, clientIp, MemoryLimiter, upstashConfigured, type LimitBackend } from "@/lib/api/rate-limit";

describe("memory rate limiter", () => {
  it("lets max requests through in a window, then refuses with a time to wait", async () => {
    let now = 1_000_000;
    const limiter = new MemoryLimiter(() => now);
    for (let i = 1; i <= 3; i++) {
      const r = await limiter.check("b", "u1", 3, 60);
      expect(r).toMatchObject({ ok: true, remaining: 3 - i });
    }
    now += 10_000;
    const refused = await limiter.check("b", "u1", 3, 60);
    expect(refused).toEqual({ ok: false, limit: 3, remaining: 0, retryAfterSec: 50 });
  });
  it("lets requests through again as the window slides", async () => {
    let now = 0;
    const limiter = new MemoryLimiter(() => now);
    await limiter.check("b", "u", 2, 60);
    now += 30_000;
    await limiter.check("b", "u", 2, 60);
    expect((await limiter.check("b", "u", 2, 60)).ok).toBe(false);
    now += 31_000; // the first one is now older than 60 s
    expect((await limiter.check("b", "u", 2, 60)).ok).toBe(true);
  });
  it("counts each person and each bucket separately", async () => {
    const limiter = new MemoryLimiter(() => 0);
    expect((await limiter.check("crud", "a", 1, 60)).ok).toBe(true);
    expect((await limiter.check("crud", "a", 1, 60)).ok).toBe(false);
    expect((await limiter.check("crud", "b", 1, 60)).ok).toBe(true);
    expect((await limiter.check("account", "a", 1, 60)).ok).toBe(true);
  });
  it("keeps counting after thousands of different keys (it forgets the quiet ones)", async () => {
    let now = 0;
    const limiter = new MemoryLimiter(() => now);
    for (let i = 0; i < 1200; i++) await limiter.check("b", `k${i}`, 5, 1);
    now += 5_000;
    expect((await limiter.check("b", "k0", 5, 1)).remaining).toBe(4);
  });
});

describe("checkLimit", () => {
  it("uses the numbers of config/api.ts", async () => {
    const seen: unknown[] = [];
    const backend: LimitBackend = { check: async (...args) => (seen.push(args), { ok: true, limit: 1, remaining: 0, retryAfterSec: 0 }) };
    await checkLimit("account", "user-1", backend);
    expect(seen[0]).toEqual(["account", "user-1", RATE_LIMITS.account.max, RATE_LIMITS.account.windowSec]);
  });
  it("lets the request through when the counter itself fails (a broken Redis must not take the app down)", async () => {
    const broken: LimitBackend = { check: async () => { throw new Error("redis down"); } };
    expect((await checkLimit("crud", "u", broken)).ok).toBe(true);
  });
});

describe("helpers", () => {
  it("knows when Upstash is set up", () => {
    expect(upstashConfigured({})).toBe(false);
    expect(upstashConfigured({ UPSTASH_REDIS_REST_URL: "https://x" })).toBe(false);
    expect(upstashConfigured({ UPSTASH_REDIS_REST_URL: "https://x", UPSTASH_REDIS_REST_TOKEN: "t" })).toBe(true);
  });
  it("takes the first address of X-Forwarded-For", () => {
    expect(clientIp(new Request("https://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } }))).toBe("1.2.3.4");
    expect(clientIp(new Request("https://x", { headers: { "x-real-ip": "5.6.7.8" } }))).toBe("5.6.7.8");
    expect(clientIp(new Request("https://x"))).toBe("unknown");
  });
});

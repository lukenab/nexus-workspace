import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import { sendToMany } from "@/lib/share-many";

const people = ["an", "binh", "chi", "dung"];

describe("sendToMany", () => {
  it("sends to everybody in the order picked, one after the other", async () => {
    const order: string[] = [];
    let running = 0;
    let most = 0;
    const result = await sendToMany(people, async (p) => {
      running++;
      most = Math.max(most, running);
      await Promise.resolve();
      order.push(p);
      running--;
    });
    expect(result).toEqual({ sent: people, failed: [], problem: null, slowDown: null });
    expect(order).toEqual(people);
    expect(most).toBe(1);
  });

  it("goes on after a failure for one person and reports who it did not reach", async () => {
    const result = await sendToMany(people, async (p) => {
      if (p === "binh") throw new ApiClientError(503, "unavailable", "busy");
      if (p === "dung") throw new TypeError("network");
    });
    expect(result.sent).toEqual(["an", "chi"]);
    expect(result.failed).toEqual(["binh", "dung"]);
    expect(result.problem).toBeNull();
  });

  it("stops at once when the thing itself is refused (404 or 422), and counts the rest as not reached", async () => {
    const tried: string[] = [];
    const result = await sendToMany(people, async (p) => {
      tried.push(p);
      if (p === "binh") throw new ApiClientError(422, "invalid", "Bộ thẻ chưa có mục nào để gửi.");
    });
    expect(tried).toEqual(["an", "binh"]);
    expect(result.sent).toEqual(["an"]);
    expect(result.failed).toEqual(["binh", "chi", "dung"]);
    expect(result.problem?.status).toBe(422);
    const notSaved = await sendToMany(people, async () => {
      throw new ApiClientError(404, "not_found", "deck");
    });
    expect(notSaved.sent).toEqual([]);
    expect(notSaved.failed).toEqual(people);
    expect(notSaved.problem?.status).toBe(404);
  });

  it("goes on after \"too much\" (429) for one person and keeps the words of the server for the person to read", async () => {
    const result = await sendToMany(people, async (p) => {
      if (p === "binh") throw new ApiClientError(429, "rate_limited", "Người này đang có 20 mục bạn gửi chưa trả lời.");
    });
    expect(result.sent).toEqual(["an", "chi", "dung"]);
    expect(result.failed).toEqual(["binh"]);
    expect(result.problem).toBeNull();
    expect(result.slowDown?.message).toBe("Người này đang có 20 mục bạn gửi chưa trả lời.");
  });

  it("keeps a failure from before the refusal in the list of the ones not reached", async () => {
    const result = await sendToMany(people, async (p) => {
      if (p === "an") throw new TypeError("network");
      if (p === "chi") throw new ApiClientError(404, "not_found", "x");
    });
    expect(result.sent).toEqual(["binh"]);
    expect(result.failed).toEqual(["an", "chi", "dung"]);
  });

  it("does nothing for nobody", async () => {
    expect(await sendToMany([], async () => {})).toEqual({ sent: [], failed: [], problem: null, slowDown: null });
  });
});

import { describe, expect, it } from "vitest";
import { scrubEvent } from "@/lib/observability";

describe("what is sent to Sentry", () => {
  it("never carries the person, cookies, headers, the query string, the body, or extra detail", () => {
    const event = scrubEvent({
      user: { id: "u", email: "a@b.com" },
      request: { cookies: { s: "1" }, headers: { authorization: "Bearer x" }, data: { text: "private note" }, query_string: "q=secret" },
      extra: { where: "POST /api/notes", body: "private", email: "a@b.com" },
    });
    expect(event.user).toBeUndefined();
    expect(event.request).toEqual({});
    expect(event.extra).toEqual({ where: "POST /api/notes" });
  });
  it("copes with an event that has none of those", () => {
    expect(scrubEvent({})).toEqual({});
  });
});

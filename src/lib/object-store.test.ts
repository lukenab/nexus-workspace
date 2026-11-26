import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { documentKey, getObjectStore, objectStoreConfigured, setObjectStoreForTests } from "@/lib/object-store";

const KEYS = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"] as const;
const saved: Record<string, string | undefined> = {};
beforeEach(() => {
  for (const k of KEYS) saved[k] = process.env[k];
  setObjectStoreForTests(null);
});
afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});
const setUp = () => {
  process.env.R2_ACCOUNT_ID = "acct123";
  process.env.R2_ACCESS_KEY_ID = "AKIATEST";
  process.env.R2_SECRET_ACCESS_KEY = "secret-test-key";
  process.env.R2_BUCKET = "nexus-docs";
};

describe("the file storage (Cloudflare R2)", () => {
  it("is not set up until all four variables are there, and then says so with a 503 instead of crashing", () => {
    for (const k of KEYS) delete process.env[k];
    expect(objectStoreConfigured()).toBe(false);
    expect(() => getObjectStore()).toThrow(ApiError);
    try {
      getObjectStore();
    } catch (e) {
      expect((e as ApiError).status).toBe(503);
    }
    setUp();
    delete process.env.R2_BUCKET;
    expect(objectStoreConfigured()).toBe(false);
    setUp();
    expect(objectStoreConfigured()).toBe(true);
  });
  it("makes a signed upload address on the account's R2 host, for the exact size and type, valid for ten minutes", async () => {
    setUp();
    const url = new URL(await getObjectStore().presignUpload("u/me/doc/de-cuong.pdf", { contentType: "application/pdf", size: 1234 }));
    expect(url.host).toBe("nexus-docs.acct123.r2.cloudflarestorage.com");
    expect(url.pathname).toBe("/u/me/doc/de-cuong.pdf");
    expect(url.searchParams.get("X-Amz-Expires")).toBe("600");
    expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(url.searchParams.get("X-Amz-SignedHeaders") ?? "").toContain("content-length");
    expect(url.toString()).not.toContain("secret-test-key");
  });
  it("makes a signed download address valid for five minutes that saves the file under its own name", async () => {
    setUp();
    const url = new URL(await getObjectStore().presignDownload("u/me/doc/de-cuong.pdf", "Đề cương.pdf"));
    expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(url.searchParams.get("response-content-disposition")).toContain("filename*=UTF-8''%C4%90%E1%BB%81%20c%C6%B0%C6%A1ng.pdf");
  });
});

describe("the key of a document in the bucket", () => {
  it("is always under the person's id and the document's id", () => {
    expect(documentKey("user-1", "doc-1", "de-cuong.pdf")).toBe("u/user-1/doc-1/de-cuong.pdf");
  });
  it("makes an unsafe name safe: no folders, no leading or doubled dots, never empty, short", () => {
    expect(documentKey("u", "d", "../../etc/passwd")).toBe("u/u/d/_._etc_passwd");
    expect(documentKey("u", "d", "Đề cương SWD392 (bản 2).pdf")).toMatch(/^u\/u\/d\/[\w.-]+\.pdf$/);
    expect(documentKey("u", "d", "...")).toBe("u/u/d/file");
    expect(documentKey("u", "d", `${"a".repeat(300)}.pdf`).length).toBeLessThan(120);
  });
});

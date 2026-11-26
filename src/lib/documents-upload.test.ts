import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ startDocumentRemote: vi.fn(), completeDocumentRemote: vi.fn(), documentUrlRemote: vi.fn(), deleteDocumentRemote: vi.fn() }));
vi.mock("@/lib/learn-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import { openDocument, removeDocument, uploadDocument } from "@/lib/documents-upload";

const doc = { id: "d1", name: "Đề cương.pdf", subjectId: null, ext: "PDF", sizeBytes: 3, hasFile: true, status: "ready" as const, createdAt: "2026-11-20T00:00:00.000Z" };
const file = () => new File(["abc"], "Đề cương.pdf", { type: "application/pdf" });
const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  api.startDocumentRemote.mockResolvedValue({ document: { ...doc, hasFile: false, status: "uploading" }, upload: { url: "https://r2.test/put/key", method: "PUT", headers: { "Content-Type": "application/pdf" } } });
  api.completeDocumentRemote.mockResolvedValue({ document: doc });
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
});
afterEach(() => vi.unstubAllGlobals());

describe("adding a document with its file", () => {
  it("asks the server first, sends the file straight to the address it gave with the headers it signed, then says it arrived", async () => {
    const f = file();
    const added = await uploadDocument(f, "s1");
    expect(api.startDocumentRemote).toHaveBeenCalledWith({ id: expect.stringMatching(/^[0-9a-f]{8}-/), name: "Đề cương.pdf", subjectId: "s1", size: 3, type: "application/pdf" });
    expect(fetchMock).toHaveBeenCalledWith("https://r2.test/put/key", { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: f });
    const id = api.startDocumentRemote.mock.calls[0][0].id;
    expect(api.completeDocumentRemote).toHaveBeenCalledWith(id);
    expect(added).toMatchObject({ id: "d1", name: "Đề cương.pdf", ext: "PDF", hasFile: true });
    expect(fetchMock.mock.invocationCallOrder[0]).toBeGreaterThan(api.startDocumentRemote.mock.invocationCallOrder[0]);
    expect(fetchMock.mock.invocationCallOrder[0]).toBeLessThan(api.completeDocumentRemote.mock.invocationCallOrder[0]);
  });
  it("passes on the server's refusal (a type or size that is not allowed, storage not set up) without sending the file", async () => {
    api.startDocumentRemote.mockRejectedValueOnce(new ApiClientError(503, "unavailable", "Chưa bật tính năng tải tệp lên."));
    await expect(uploadDocument(file(), null)).rejects.toThrow("Chưa bật tính năng tải tệp lên.");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(api.completeDocumentRemote).not.toHaveBeenCalled();
  });
  it("says so when the bucket does not take the file, and does not tell the server it arrived", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 403 });
    await expect(uploadDocument(file(), null)).rejects.toThrow("Không tải được tệp lên. Hãy thử lại.");
    expect(api.completeDocumentRemote).not.toHaveBeenCalled();
  });
  it("says so when the network is down while sending", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await expect(uploadDocument(file(), null)).rejects.toThrow("mạng");
    expect(api.completeDocumentRemote).not.toHaveBeenCalled();
  });
});

describe("removing a document", () => {
  it("asks the server to remove it, and treats 'already gone' as done", async () => {
    api.deleteDocumentRemote.mockResolvedValueOnce({ ok: true });
    await removeDocument("d1");
    expect(api.deleteDocumentRemote).toHaveBeenCalledWith("d1");
    api.deleteDocumentRemote.mockRejectedValueOnce(new ApiClientError(404, "not_found", "Không tìm thấy."));
    await expect(removeDocument("d1")).resolves.toBeUndefined();
  });
  it("passes on any other refusal, so the document stays on the screen", async () => {
    api.deleteDocumentRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    await expect(removeDocument("d1")).rejects.toThrow("Không kết nối");
  });
});

describe("opening a document", () => {
  it("asks for a fresh signed address and goes to it", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { assign } });
    api.documentUrlRemote.mockResolvedValue("https://r2.test/get/key?sig=1");
    await openDocument("d1");
    expect(api.documentUrlRemote).toHaveBeenCalledWith("d1");
    expect(assign).toHaveBeenCalledWith("https://r2.test/get/key?sig=1");
  });
});

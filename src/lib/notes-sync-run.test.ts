import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  fetchAllNotes: vi.fn(),
  fetchCategories: vi.fn(),
  createNoteRemote: vi.fn(),
  patchNoteRemote: vi.fn(),
  deleteNoteRemote: vi.fn(),
  lifecycleNoteRemote: vi.fn(),
  createCategoryRemote: vi.fn(),
  patchCategoryRemote: vi.fn(),
  deleteCategoryRemote: vi.fn(),
  importCategoriesRemote: vi.fn(),
  importNotesRemote: vi.fn(),
}));
vi.mock("@/lib/notes-api", () => api);

import { ApiClientError } from "@/lib/api/client";
import type { ServerNote } from "@/lib/notes-api";
import { applyServerNotes, chunkNotes, flush, hasUnsyncedNotes, pendingNoteRequests, resetNoteSync, setNotesResyncHandler, settleNotes, startNoteSync } from "@/lib/notes-sync-run";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import { INBOX_CATEGORY } from "@/config/notes";
import type { Note, PlanTask } from "@/types/nexus";

const note = (id: string, over: Partial<Note> = {}): Note => ({ id, cat: "inbox", title: id, edited: "Hôm qua", pinned: false, draft: "", blocks: [], ...over });
const server = (id: string, over: Partial<ServerNote> = {}, updatedAt = "2026-11-26T10:00:00.000Z"): ServerNote => ({
  id,
  categoryId: null,
  title: id,
  pinned: false,
  draft: "",
  blocks: [],
  source: "manual",
  archivedAt: null,
  deletedAt: null,
  createdAt: "2026-11-25T10:00:00.000Z",
  updatedAt,
  ...over,
});
const cat = (id: string, name = id) => ({ id, name, color: "#123456" });
const task = (id: string, links: string[]): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links });
const store = () => useNotes.getState();
const ids = () => store().notes.map((n) => n.id);
const settle = async () => {
  await vi.advanceTimersByTimeAsync(0);
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await settle();
};
const backup = vi.fn();
const apply = (over: { owner?: boolean; notes?: ServerNote[]; categories?: ReturnType<typeof cat>[] } = {}) =>
  applyServerNotes({ userId: "me", owner: over.owner ?? false, notes: over.notes ?? [], categories: (over.categories ?? []).map((c, position) => ({ ...c, position })) });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal("document", { addEventListener: vi.fn(), documentElement: { dataset: { db: "on" } } });
  vi.stubGlobal("window", { localStorage: { setItem: backup, getItem: () => null } });
  resetNoteSync();
  setNotesResyncHandler(null);
  useNotes.setState({ notes: [], categories: [INBOX_CATEGORY], syncedFor: null, remote: false, seeded: true });
  usePlan.setState({ tasks: [] });
  useUi.setState({ toast: null });
  api.createNoteRemote.mockImplementation(async (id: string) => ({ note: server(id, {}, "2026-11-26T11:00:00.000Z") }));
  api.patchNoteRemote.mockImplementation(async (id: string) => ({ note: server(id, {}, "2026-11-26T12:00:00.000Z") }));
  api.deleteNoteRemote.mockResolvedValue({ ok: true });
  api.lifecycleNoteRemote.mockResolvedValue({ ok: true });
  api.createCategoryRemote.mockImplementation(async (c: { id: string }) => ({ category: { ...c, position: 1 } }));
  api.patchCategoryRemote.mockImplementation(async (id: string) => ({ category: { id, name: "x", color: "#123456", position: 1 } }));
  api.deleteCategoryRemote.mockResolvedValue({ ok: true });
  startNoteSync();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The browser is synced with a server that holds these notes. */
async function connected(...notes: ServerNote[]) {
  useNotes.setState({ syncedFor: "me" });
  await apply({ notes });
  api.createNoteRemote.mockClear();
  api.patchNoteRemote.mockClear();
}

describe("the first sync as a person", () => {
  it("sends the owner's categories and notes once, with the server's ids, and adopts the server's list", async () => {
    useNotes.setState({
      categories: [INBOX_CATEGORY, cat("swd", "SWD392")],
      notes: [note("n1", { cat: "swd", title: "Một", edited: "3 ngày trước", pinned: true }), note("n2", { cat: "inbox", title: "Hai", edited: "Hôm qua" })],
    });
    api.importCategoriesRemote.mockResolvedValue({ categories: [{ localId: "swd", id: "cat-1" }] });
    api.importNotesRemote.mockResolvedValue({ notes: [{ localId: "n1", id: "srv-1" }, { localId: "n2", id: "srv-2" }] });
    api.fetchAllNotes.mockResolvedValue([server("srv-1", { categoryId: "cat-1", title: "Một", pinned: true }), server("srv-2", { title: "Hai" })]);
    api.fetchCategories.mockResolvedValue([{ ...cat("cat-1", "SWD392"), position: 1 }]);

    await apply({ owner: true });

    expect(api.importCategoriesRemote).toHaveBeenCalledWith([{ localId: "swd", name: "SWD392", color: "#123456" }]);
    const sent = api.importNotesRemote.mock.calls[0][0];
    expect(sent.map((n: { localId: string; categoryId: string | null }) => [n.localId, n.categoryId])).toEqual([["n1", "cat-1"], ["n2", null]]);
    expect(ids()).toEqual(["srv-1", "srv-2"]);
    expect(store().categories.map((c) => c.id)).toEqual(["inbox", "cat-1"]);
    expect(store().notes[0]).toMatchObject({ cat: "cat-1", edited: "3 ngày trước", pinned: true }); // the text the person already saw stays
    expect(store()).toMatchObject({ syncedFor: "me", remote: true });
    expect(hasUnsyncedNotes()).toBe(false);
  });
  it("re-points the tasks' links at the server's ids and drops a link to a note that does not exist", async () => {
    useNotes.setState({ notes: [note("n1")] });
    usePlan.setState({ tasks: [task("t1", ["n1", "ghost"])] });
    api.importNotesRemote.mockResolvedValue({ notes: [{ localId: "n1", id: "srv-1" }] });
    api.fetchAllNotes.mockResolvedValue([server("srv-1")]);
    api.fetchCategories.mockResolvedValue([]);
    await apply({ owner: true });
    expect(usePlan.getState().tasks[0].links).toEqual(["srv-1"]);
  });
  it("drops the links to notes that do not exist even when the browser had no notes at all", async () => {
    usePlan.setState({ tasks: [task("t1", ["old-sample-id"])] });
    await apply({ owner: true });
    expect(usePlan.getState().tasks[0].links).toEqual([]);
  });
  it("imports nothing when the server already has notes (another browser did it): the old copy is kept aside, so nothing is made twice", async () => {
    useNotes.setState({ notes: [note("same"), note("new-local")], categories: [INBOX_CATEGORY, cat("swd")] });
    await apply({ owner: true, notes: [server("srv-1")] });
    expect(api.importNotesRemote).not.toHaveBeenCalled();
    expect(api.importCategoriesRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-notes-backup-unsynced", expect.stringContaining("new-local"));
    expect(ids()).toEqual(["srv-1"]);
  });
  it("sends nothing for somebody who is not the owner: their old copy is kept aside and they start with the server's list", async () => {
    useNotes.setState({ notes: [note("old-1")], categories: [INBOX_CATEGORY, cat("swd")] });
    await apply({ notes: [server("srv-1")] });
    expect(api.importNotesRemote).not.toHaveBeenCalled();
    expect(api.importCategoriesRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-notes-backup-unsynced", expect.stringContaining("old-1"));
    expect(ids()).toEqual(["srv-1"]);
    expect(store().categories.map((c) => c.id)).toEqual(["inbox"]);
  });
  it("never sends what the browser held for somebody else, even for the owner, and keeps it aside under their id", async () => {
    useNotes.setState({ notes: [note("theirs")], syncedFor: "someone-else" });
    await apply({ owner: true });
    expect(api.importNotesRemote).not.toHaveBeenCalled();
    expect(backup).toHaveBeenCalledWith("nexus-notes-backup-someone-else", expect.stringContaining("theirs"));
    expect(ids()).toEqual([]);
    expect(store().syncedFor).toBe("me");
  });
  it("makes no backup when there was nothing to keep", async () => {
    await apply({ notes: [server("srv-1")] });
    expect(backup).not.toHaveBeenCalledWith(expect.stringContaining("nexus-notes-backup"), expect.anything());
  });
});

describe("a category named Hộp thư on the server", () => {
  it("is not shown next to the real Hộp thư; its notes are in Hộp thư, and the server's category is cleared for each", async () => {
    useNotes.setState({ syncedFor: "me" });
    await apply({ notes: [server("a", { categoryId: "ghost" }), server("b", { categoryId: "swd" })], categories: [cat("ghost", "Hộp thư"), cat("swd", "SWD392")] });
    expect(store().categories.map((c) => c.name)).toEqual(["Hộp thư", "SWD392"]);
    expect(store().notes.map((n) => [n.id, n.cat])).toEqual([["a", "inbox"], ["b", "swd"]]);
    await advance(100);
    expect(api.patchNoteRemote).toHaveBeenCalledTimes(1);
    expect(api.patchNoteRemote).toHaveBeenCalledWith("a", { categoryId: null }, "2026-11-26T10:00:00.000Z");
  });
});

describe("splitting a big import", () => {
  it("makes calls of at most 100 notes and about 180 KB", () => {
    const small = Array.from({ length: 250 }, (_, i) => ({ i }));
    expect(chunkNotes(small).map((c) => c.length)).toEqual([100, 100, 50]);
    const big = Array.from({ length: 5 }, () => ({ text: "x".repeat(80_000) }));
    expect(chunkNotes(big).map((c) => c.length)).toEqual([2, 2, 1]);
    expect(chunkNotes([])).toEqual([]);
    expect(chunkNotes([{ text: "x".repeat(400_000) }])).toHaveLength(1); // one note alone is never cut
  });
});

describe("later refreshes", () => {
  it("replaces the browser's list with the server's, and puts a note whose category is gone in Hộp thư", async () => {
    await connected(server("a", { title: "Cũ" }));
    useNotes.setState({ notes: [note("a", { title: "Cũ" })] });
    await apply({ notes: [server("a", { title: "Đã sửa ở máy khác" }), server("b", { categoryId: "cat-gone" })], categories: [] });
    expect(store().notes.map((n) => [n.id, n.title, n.cat])).toEqual([["a", "Đã sửa ở máy khác", "inbox"], ["b", "b", "inbox"]]);
    expect(api.patchNoteRemote).not.toHaveBeenCalled();
    await advance(2000);
    expect(api.patchNoteRemote).toHaveBeenCalledTimes(1); // "b" is in Hộp thư here but in a category that is gone on the server: it is told so once
    expect(api.patchNoteRemote.mock.calls[0][1]).toEqual({ categoryId: null });
  });
  it("keeps what the person changed here, and sends it right away", async () => {
    await connected(server("a", { title: "Cũ" }));
    usePlan.setState({ tasks: [] });
    useNotes.getState().updateNote("a", { title: "Mới" });
    await apply({ notes: [server("a", { title: "Cũ" })] });
    expect(store().notes[0].title).toBe("Mới");
    await advance(100);
    expect(api.patchNoteRemote).toHaveBeenCalledWith("a", { title: "Mới" }, "2026-11-26T10:00:00.000Z");
  });
});

describe("sending changes", () => {
  it("sends a new note with the id it already has, after the category it is in", async () => {
    await connected();
    const catId = useNotes.getState().addCategory("Mục mới");
    const id = useNotes.getState().createNote({ cat: catId, title: "Bài", template: "blank" });
    await advance(700);
    expect(api.createCategoryRemote).toHaveBeenCalledWith({ id: catId, name: "Mục mới", color: expect.any(String) });
    expect(api.createNoteRemote).toHaveBeenCalledWith(id, expect.objectContaining({ categoryId: catId, title: "Bài" }), "manual");
    expect(api.createCategoryRemote.mock.invocationCallOrder[0]).toBeLessThan(api.createNoteRemote.mock.invocationCallOrder[0]);
    expect(id).toMatch(/^[0-9a-f]{8}-/);
    expect(catId).toMatch(/^[0-9a-f]{8}-/);
  });
  it("sends a new name for a category the server knows, and nothing when the name is only typed the same", async () => {
    useNotes.setState({ syncedFor: "me" });
    await apply({ categories: [cat("swd", "SWD392")] });
    expect(useNotes.getState().renameCategory("swd", "SWD392")).toBeNull();
    await advance(700);
    expect(api.patchCategoryRemote).not.toHaveBeenCalled();
    expect(useNotes.getState().renameCategory("swd", "  Phần mềm  ")).toBeNull();
    await advance(700);
    expect(api.patchCategoryRemote).toHaveBeenCalledTimes(1);
    expect(api.patchCategoryRemote).toHaveBeenCalledWith("swd", { name: "Phần mềm" });
    await advance(2000);
    expect(api.patchCategoryRemote).toHaveBeenCalledTimes(1); // once it is known, it is not sent again
  });
  it("deletes a category on the server after its notes were moved to Hộp thư", async () => {
    useNotes.setState({ syncedFor: "me" });
    await apply({ categories: [cat("swd", "SWD392")], notes: [server("a", { categoryId: "swd" })] });
    api.patchNoteRemote.mockClear();
    const removed = useNotes.getState().removeCategory("swd");
    expect(removed).toMatchObject({ noteIds: ["a"] });
    expect(store().notes.find((n) => n.id === "a")?.cat).toBe("inbox");
    await advance(700);
    expect(api.patchNoteRemote).toHaveBeenCalledWith("a", { categoryId: null }, expect.any(String));
    expect(api.deleteCategoryRemote).toHaveBeenCalledWith("swd");
    expect(api.patchNoteRemote.mock.invocationCallOrder[0]).toBeLessThan(api.deleteCategoryRemote.mock.invocationCallOrder[0]);
  });
  it("a delete that is undone at once sends nothing", async () => {
    useNotes.setState({ syncedFor: "me" });
    await apply({ categories: [cat("swd", "SWD392")], notes: [server("a", { categoryId: "swd" })] });
    api.patchNoteRemote.mockClear();
    const removed = useNotes.getState().removeCategory("swd")!;
    useNotes.getState().restoreCategory(removed);
    await advance(700);
    expect(api.deleteCategoryRemote).not.toHaveBeenCalled();
    expect(api.patchNoteRemote).not.toHaveBeenCalled();
    expect(store().notes.find((n) => n.id === "a")?.cat).toBe("swd");
    expect(store().categories.map((c) => c.id)).toEqual(["inbox", "swd"]);
  });
  it("sends an email saved from the mailbox with its source", async () => {
    await connected();
    useNotes.getState().saveEmailNote({ id: "g1", from: "A <a@x.vn>", subject: "Thư", snippet: "nội dung", time: "09:00" } as never);
    await advance(700);
    expect(api.createNoteRemote).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ title: "Thư" }), "gmail");
  });
  it("makes a category once and selects the existing one when the name is used (ignoring case)", async () => {
    await connected();
    const a = useNotes.getState().addCategory("Ý tưởng");
    const b = useNotes.getState().addCategory("  ý TƯỞNG ");
    expect(b).toBe(a);
    expect(store().categories.filter((c) => c.name === "Ý tưởng")).toHaveLength(1);
    expect(useNotes.getState().addCategory("hộp thư")).toBe("inbox");
    await advance(700);
    expect(api.createCategoryRemote).toHaveBeenCalledTimes(1);
  });
  it("waits for a pause in typing and sends one patch with only what changed, and the version it last saw", async () => {
    await connected(server("a", { title: "Cũ" }, "2026-11-26T10:00:00.000Z"));
    for (const t of ["M", "Mớ", "Mới"]) {
      useNotes.getState().updateNote("a", { title: t });
      await advance(200);
    }
    expect(api.patchNoteRemote).not.toHaveBeenCalled();
    await advance(500);
    expect(api.patchNoteRemote).toHaveBeenCalledTimes(1);
    expect(api.patchNoteRemote).toHaveBeenCalledWith("a", { title: "Mới" }, "2026-11-26T10:00:00.000Z");
    useNotes.getState().updateNote("a", { draft: "viết tiếp" });
    await advance(700);
    expect(api.patchNoteRemote).toHaveBeenLastCalledWith("a", { draft: "viết tiếp" }, "2026-11-26T12:00:00.000Z");
  });
  it("sends a ticked check item as a change of the blocks", async () => {
    await connected(server("a", { blocks: [{ k: "check", items: [{ t: "x", done: false }] }] }));
    useNotes.getState().toggleCheck("a", 0, 0);
    await advance(700);
    expect(api.patchNoteRemote.mock.calls[0][1]).toEqual({ blocks: [{ k: "check", items: [{ t: "x", done: true }] }] });
  });
  it("puts a note away and brings it back through the Lưu trữ calls, not a patch", async () => {
    await connected(server("a"));
    useNotes.getState().setLifecycle("a", { archivedAt: "2026-11-26T05:00:00.000Z" });
    await advance(700);
    useNotes.getState().setLifecycle("a", { archivedAt: null });
    await advance(700);
    expect(api.lifecycleNoteRemote.mock.calls.map((c) => c[1])).toEqual(["archive", "restore"]);
    expect(api.patchNoteRemote).not.toHaveBeenCalled();
  });
  it("treats 'already gone' as done when the 24 hours are over and the note is wiped here", async () => {
    await connected(server("a", { archivedAt: "2026-11-24T00:00:00.000Z", deletedAt: "2026-11-24T01:00:00.000Z" }));
    api.deleteNoteRemote.mockRejectedValueOnce(new ApiClientError(404, "not_found", "Không tìm thấy."));
    useNotes.getState().purgeDeleted(Date.parse("2026-11-26T00:00:00.000Z"));
    await advance(700);
    expect(api.deleteNoteRemote).toHaveBeenCalledWith("a");
    expect(useUi.getState().toast).toBeNull();
    expect(pendingNoteRequests()).toBe(0);
  });
  it("sends nothing before the server has been reached", async () => {
    useNotes.getState().createNote({ cat: "inbox", title: "chỉ ở máy", template: "blank" });
    await advance(2000);
    await flush();
    expect(api.createNoteRemote).not.toHaveBeenCalled();
  });
  it("lets the tasks wait until the notes they link to have reached the server", async () => {
    await connected();
    let release: () => void = () => undefined;
    api.createNoteRemote.mockImplementationOnce(
      (id: string) =>
        new Promise((resolve) => {
          release = () => resolve({ note: server(id) });
        }),
    );
    useNotes.getState().createNote({ cat: "inbox", title: "x", template: "blank" });
    let settled = false;
    void settleNotes().then(() => void (settled = true));
    await advance(10);
    expect(api.createNoteRemote).toHaveBeenCalledTimes(1);
    expect(settled).toBe(false);
    release();
    await advance(10);
    expect(settled).toBe(true);
  });
});

describe("when the server does not take a change", () => {
  it("tells the person why, and asks for the server's version (a refusal)", async () => {
    const resync = vi.fn();
    setNotesResyncHandler(resync);
    await connected(server("a"));
    api.patchNoteRemote.mockRejectedValueOnce(new ApiClientError(422, "validation", "Giá trị không hợp lệ."));
    useNotes.getState().updateNote("a", { title: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Giá trị không hợp lệ.");
    expect(resync).toHaveBeenCalledTimes(1);
  });
  it("says the note was changed elsewhere for a conflict (two tabs)", async () => {
    const resync = vi.fn();
    setNotesResyncHandler(resync);
    await connected(server("a"));
    api.patchNoteRemote.mockRejectedValueOnce(new ApiClientError(409, "conflict", "Dữ liệu đã được sửa ở nơi khác."));
    useNotes.getState().updateNote("a", { title: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Ghi chú này đã được sửa ở nơi khác. Đã tải bản mới nhất.");
    expect(resync).toHaveBeenCalled();
  });
  it("keeps the change and tries again later when the server cannot be reached, telling the person only once", async () => {
    await connected(server("a"));
    api.patchNoteRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    useNotes.getState().updateNote("a", { title: "x" });
    await advance(700);
    expect(useUi.getState().toast?.message).toBe("Chưa lưu được ghi chú lên máy chủ. Nexus sẽ thử lại.");
    expect(hasUnsyncedNotes()).toBe(true);
    expect(store().notes[0].title).toBe("x");
    useUi.setState({ toast: null });
    await advance(15_500);
    expect(api.patchNoteRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedNotes()).toBe(false);
  });
  it("tries a category that failed to reach the server again, and sends the note after it", async () => {
    await connected();
    api.createCategoryRemote.mockRejectedValueOnce(new ApiClientError(0, "network", "Không kết nối được máy chủ."));
    const catId = useNotes.getState().addCategory("Mục");
    await advance(700);
    expect(hasUnsyncedNotes()).toBe(true);
    await advance(15_500);
    expect(api.createCategoryRemote).toHaveBeenCalledTimes(2);
    expect(hasUnsyncedNotes()).toBe(false);
    expect(store().categories.some((c) => c.id === catId)).toBe(true);
  });
});

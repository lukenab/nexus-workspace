import { describe, expect, it } from "vitest";
import { changedCategories, diffNotes, isEmptyNoteOps, mergeCategories, mergeNotes, newCategories, noteFieldsOf, noteFromServer, removedCategories, toCategoryId } from "@/lib/notes-sync";
import type { ServerNote } from "@/lib/notes-api";
import type { Note } from "@/types/nexus";

const note = (id: string, over: Partial<Note> = {}): Note => ({ id, cat: "inbox", title: id, edited: "Hôm qua", pinned: false, draft: "", blocks: [], ...over });
const known = (...notes: Note[]) => new Map(notes.map((n) => [n.id, n]));
const server = (id: string, over: Partial<ServerNote> = {}): ServerNote => ({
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
  updatedAt: "2026-11-25T10:00:00.000Z",
  ...over,
});

describe("a note as the server and the browser see it", () => {
  it("has no category on the server for Hộp thư, and Hộp thư in the browser for no category", () => {
    expect(toCategoryId("inbox")).toBeNull();
    expect(toCategoryId("c-1")).toBe("c-1");
    expect(noteFieldsOf(note("a", { cat: "inbox" })).categoryId).toBeNull();
    expect(noteFromServer(server("a")).cat).toBe("inbox");
    expect(noteFromServer(server("a", { categoryId: "c-1" })).cat).toBe("c-1");
  });
  it("gets its 'last edited' text from the time on the server, unless the browser knows better", () => {
    expect(noteFromServer(server("a", { updatedAt: new Date().toISOString() })).edited).toBe("Vừa xong");
    expect(noteFromServer(server("a"), "3 ngày trước").edited).toBe("3 ngày trước");
  });
  it("keeps an email saved from the mailbox marked as one", () => {
    expect(noteFromServer(server("a", { source: "gmail" })).src).toBe("gmail");
    expect(noteFromServer(server("a")).src).toBeUndefined();
  });
  it("copies the blocks, so a request does not change when the screen does", () => {
    const n = note("a", { blocks: [{ k: "check", items: [{ t: "x", done: false }] }] });
    const f = noteFieldsOf(n);
    (n.blocks[0] as { k: "check"; items: { t: string; done: boolean }[] }).items[0].done = true;
    expect((f.blocks[0] as { items: { done: boolean }[] }).items[0].done).toBe(false);
  });
});

describe("what to send to the server", () => {
  it("sends nothing when the browser and the server agree, whatever the 'last edited' text", () => {
    const a = note("a", { blocks: [{ k: "p", text: "x" }] });
    expect(isEmptyNoteOps(diffNotes(known(a), [{ ...a, edited: "Vừa xong" }]))).toBe(true);
    expect(isEmptyNoteOps(diffNotes(known(), []))).toBe(true);
  });
  it("creates the notes the server does not know", () => {
    expect(diffNotes(known(note("a")), [note("a"), note("b")]).create.map((n) => n.id)).toEqual(["b"]);
  });
  it("patches only the fields that changed, with the category as the server knows it", () => {
    const ops = diffNotes(known(note("a", { title: "Cũ", draft: "d" })), [note("a", { title: "Mới", draft: "d", cat: "c-1", pinned: true })]);
    expect(ops.patch).toEqual([{ id: "a", fields: { categoryId: "c-1", title: "Mới", pinned: true } }]);
    expect(diffNotes(known(note("a", { cat: "c-1" })), [note("a", { cat: "inbox" })]).patch[0].fields).toEqual({ categoryId: null });
  });
  it("sees a change inside the blocks and sends the whole list", () => {
    const before = note("a", { blocks: [{ k: "check", items: [{ t: "1", done: false }] }] });
    const after = note("a", { blocks: [{ k: "check", items: [{ t: "1", done: true }] }] });
    expect(diffNotes(known(before), [after]).patch).toEqual([{ id: "a", fields: { blocks: after.blocks } }]);
  });
  it("removes the notes that are gone", () => {
    expect(diffNotes(known(note("a"), note("b")), [note("a")]).remove).toEqual(["b"]);
  });
  it("puts a note away through the Lưu trữ calls, not through a patch", () => {
    const ops = diffNotes(known(note("a")), [note("a", { archivedAt: "2026-11-25T01:00:00Z" })]);
    expect(ops.lifecycle).toEqual([{ id: "a", steps: ["archive"] }]);
    expect(ops.patch).toEqual([]);
  });
  it("creates a note and then puts it away when it was made and archived before the sync", () => {
    const ops = diffNotes(known(), [note("a", { archivedAt: "2026-11-25T01:00:00Z" })]);
    expect(ops.create.map((n) => n.id)).toEqual(["a"]);
    expect(ops.lifecycle).toEqual([{ id: "a", steps: ["archive"] }]);
  });
});

describe("categories", () => {
  it("finds the ones the server does not know, never Hộp thư", () => {
    const all = [{ id: "inbox", name: "Hộp thư", color: "#888888" }, { id: "c-1", name: "Một", color: "#111111" }, { id: "c-2", name: "Hai", color: "#222222" }];
    expect(newCategories(new Set(["c-1"]), all).map((c) => c.id)).toEqual(["c-2"]);
  });
  it("merges the server's list with the ones only this browser has made, but not with ones another browser removed", () => {
    const s = [{ id: "c-1", name: "Một", color: "#111111" }];
    const local = [{ id: "inbox", name: "Hộp thư", color: "#888888" }, { id: "c-1", name: "Một", color: "#111111" }, { id: "c-new", name: "Mới", color: "#333333" }, { id: "c-gone", name: "Đã mất", color: "#444444" }];
    expect(mergeCategories(s, local, new Set(["c-1", "c-gone"])).map((c) => c.id)).toEqual(["c-1", "c-new"]);
  });
});

describe("meeting the server again after a while", () => {
  const merge = (base: Note[], local: Note[], serverNotes: Note[]) => mergeNotes(known(...base), local, serverNotes);

  it("takes the server's version of a note the person did not touch", () => {
    const out = merge([note("a", { title: "Cũ" })], [note("a", { title: "Cũ" })], [note("a", { title: "Sửa ở máy khác", edited: "Hôm nay" })]);
    expect(out).toEqual([note("a", { title: "Sửa ở máy khác", edited: "Hôm nay" })]);
  });
  it("keeps what the person changed, field by field, with their 'last edited' text", () => {
    const out = merge([note("a", { title: "Cũ", draft: "" })], [note("a", { title: "Tôi sửa", draft: "", edited: "Vừa xong" })], [note("a", { title: "Cũ", draft: "Họ viết", edited: "Hôm qua" })]);
    expect(out[0]).toMatchObject({ title: "Tôi sửa", draft: "Họ viết", edited: "Vừa xong" });
  });
  it("keeps the category the person chose", () => {
    expect(merge([note("a")], [note("a", { cat: "c-1" })], [note("a")])[0].cat).toBe("c-1");
  });
  it("keeps a note made offline, adds one made elsewhere, drops one removed elsewhere, and keeps removed what the person removed", () => {
    const out = merge([note("a"), note("b"), note("c")], [note("a"), note("c"), note("offline")], [note("a"), note("b"), note("elsewhere")]);
    expect(out.map((n) => n.id).sort()).toEqual(["a", "elsewhere", "offline"]);
  });
  it("keeps what the person did in Lưu trữ", () => {
    expect(merge([note("a")], [note("a", { archivedAt: "2026-11-25T01:00:00Z" })], [note("a")])[0].archivedAt).toBe("2026-11-25T01:00:00Z");
    expect(merge([note("a")], [note("a")], [note("a", { archivedAt: "2026-11-25T02:00:00Z" })])[0].archivedAt).toBe("2026-11-25T02:00:00Z");
  });
  it("trusts the server when nothing is known about the browser's earlier state", () => {
    const out = merge([], [note("a", { title: "Cũ trong trình duyệt" }), note("only-here")], [note("a", { title: "Của server" }), note("b")]);
    expect(out.find((n) => n.id === "a")?.title).toBe("Của server");
    expect(out.map((n) => n.id).sort()).toEqual(["a", "b", "only-here"]);
  });
  it("sends nothing afterwards when the person changed nothing", () => {
    const serverNotes = [note("a", { title: "Mới ở server" }), note("b")];
    const out = merge([note("a"), note("b")], [note("a"), note("b")], serverNotes);
    expect(isEmptyNoteOps(diffNotes(known(...serverNotes), out))).toBe(true);
  });
});

describe("categories that changed or went away", () => {
  const c = (id: string, name: string, color = "#111111") => ({ id, name, color });
  const known = new Map([["a", { name: "A", color: "#111111" }], ["b", { name: "B", color: "#111111" }], ["old", {}]]);

  it("finds a new name or color, ignores what is the same, and never touches Hộp thư or a category the server does not know", () => {
    const now = [c("inbox", "Hộp thư"), c("a", "A2"), c("b", "B", "#222222"), c("new", "Mới")];
    expect(changedCategories(known, now)).toEqual([{ id: "a", patch: { name: "A2" } }, { id: "b", patch: { color: "#222222" } }]);
  });
  it("cannot tell a change for a category whose saved name is not known (an older saved base)", () => {
    expect(changedCategories(known, [c("old", "Bất kỳ")])).toEqual([]);
  });
  it("finds the categories the server has and the browser no longer shows", () => {
    expect(removedCategories(known, [c("inbox", "Hộp thư"), c("a", "A")])).toEqual(["b", "old"]);
  });
  it("newCategories takes a map as well as a set", () => {
    expect(newCategories(known, [c("a", "A"), c("x", "X")]).map((x) => x.id)).toEqual(["x"]);
  });
});

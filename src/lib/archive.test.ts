import { describe, expect, it } from "vitest";
import { buildArchive, isArchived, isExpired, isLive, live, type ArchiveSource } from "@/lib/archive";
import type { Habit } from "@/types/habits";
import type { Deck } from "@/types/learn";
import type { Note, PlanTask } from "@/types/nexus";
import type { Subject } from "@/types/subjects";

const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const note = (id: string, over: Partial<Note> = {}): Note => ({ id, cat: "inbox", title: id, edited: "", pinned: false, draft: "", blocks: [], ...over });
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, name: id, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: {}, ...over });
const deck = (id: string, over: Partial<Deck> = {}): Deck => ({ id, subjectId: null, title: id, kind: "cards", items: [], lastAt: 0, ...over });
const subject = (id: string, name: string): Subject => ({ id, name, color: "#7a56c4", archivedAt: null, createdAt: "2026-11-01T00:00:00Z" });
const src = (over: Partial<ArchiveSource> = {}): ArchiveSource => ({ tasks: [], notes: [], habits: [], decks: [], categories: [{ id: "swd", name: "Bài giảng", color: "#fff" }], subjects: [], ...over });

const T1 = "2026-11-24T10:00:00.000Z";
const T2 = "2026-11-25T10:00:00.000Z";
const T3 = "2026-11-26T10:00:00.000Z";

describe("what counts as in use", () => {
  it("is neither archived nor deleted", () => {
    expect(isLive({})).toBe(true);
    expect(isLive({ archivedAt: null, deletedAt: null })).toBe(true);
    expect(isLive({ archivedAt: T1 })).toBe(false);
    expect(isLive({ deletedAt: T1 })).toBe(false);
  });
  it("lists as archived only what is put away and not deleted", () => {
    expect(isArchived({ archivedAt: T1 })).toBe(true);
    expect(isArchived({ archivedAt: T1, deletedAt: T2 })).toBe(false);
    expect(isArchived({})).toBe(false);
  });
  it("filters a list down to what is in use", () => {
    expect(live([task("a"), task("b", { archivedAt: T1 }), task("c", { deletedAt: T1 })]).map((t) => t.id)).toEqual(["a"]);
  });
  it("expires a delete after 24 hours, never an item that is not deleted", () => {
    const now = Date.parse(T3);
    expect(isExpired({ deletedAt: new Date(now - 23 * 3600_000).toISOString() }, now)).toBe(false);
    expect(isExpired({ deletedAt: new Date(now - 24 * 3600_000).toISOString() }, now)).toBe(true);
    expect(isExpired({ archivedAt: T1 }, now)).toBe(false);
  });
});

describe("the archive list", () => {
  const data = src({
    subjects: [subject("s1", "SWD392")],
    tasks: [task("t-open", { title: "Nộp báo cáo", subjectId: "s1", archivedAt: T1 }), task("t-done", { title: "Làm slide", status: "done", archivedAt: T3 }), task("t-live"), task("t-deleted", { archivedAt: T1, deletedAt: T2 })],
    notes: [note("n1", { title: "Ôn thi", cat: "swd", archivedAt: T2 }), note("n2", { title: "Thư", cat: "gone", archivedAt: T1 })],
    habits: [habit("h1", { name: "Chạy bộ", days: [0, 2, 4], archivedAt: T2 }), habit("h2", { name: "Uống nước", archivedAt: T1 })],
    decks: [deck("d1", { title: "Design Pattern", subjectId: "s1", items: [{ id: "i", q: "", a: "", ease: 2.5, ivl: 0, dueDay: 0 }, { id: "j", q: "", a: "", ease: 2.5, ivl: 0, dueDay: 0 }], archivedAt: T3 }), deck("d2", { title: "Chưa lưu trữ" })],
  });

  it("lists only archived items, newest archived first (same time: by id), across the four kinds", () => {
    const { entries, counts } = buildArchive(data, { tab: "all", q: "" });
    expect(entries.map((e) => e.id)).toEqual(["d1", "t-done", "h1", "n1", "h2", "n2", "t-open"]);
    expect(counts).toEqual({ all: 7, task: 2, note: 2, habit: 2, deck: 1 });
  });
  it("works out the line under each title when it is read", () => {
    const sub = (id: string) => buildArchive(data, { tab: "all", q: "" }).entries.find((e) => e.id === id)!.sub;
    expect(sub("t-open")).toBe("SWD392");
    expect(sub("t-done")).toBe("Việc · Đã hoàn thành");
    expect(sub("n1")).toBe("Ghi chú · Bài giảng");
    expect(sub("n2")).toBe("Ghi chú · Hộp thư"); // a note whose category is gone
    expect(sub("h1")).toBe("Thói quen · 3 ngày/tuần");
    expect(sub("h2")).toBe("Thói quen · Mỗi ngày");
    expect(sub("d1")).toBe("SWD392 · 2 mục");
  });
  it("shows a renamed subject straight away (nothing is stored in the row)", () => {
    const renamed = { ...data, subjects: [subject("s1", "Kỹ thuật phần mềm")] };
    expect(buildArchive(renamed, { tab: "task", q: "" }).entries.find((e) => e.id === "t-open")?.sub).toBe("Kỹ thuật phần mềm");
  });
  it("filters by kind and keeps the tab counts of every kind", () => {
    const { entries, counts } = buildArchive(data, { tab: "habit", q: "" });
    expect(entries.map((e) => e.id)).toEqual(["h1", "h2"]);
    expect(counts.all).toBe(7);
  });
  it("searches titles ignoring case and accents, without changing the counts", () => {
    const { entries, counts } = buildArchive(data, { tab: "all", q: "  on thi " });
    expect(entries.map((e) => e.id)).toEqual(["n1"]);
    expect(counts.all).toBe(7);
    expect(buildArchive(data, { tab: "all", q: "zzz" }).entries).toEqual([]);
  });
  it("treats search characters as plain text", () => {
    expect(buildArchive(data, { tab: "all", q: "%" }).entries).toEqual([]);
    expect(buildArchive(data, { tab: "all", q: "(" }).entries).toEqual([]);
  });
  it("names an item without a title", () => {
    const { entries } = buildArchive(src({ tasks: [task("x", { title: "", archivedAt: T1 })] }), { tab: "all", q: "" });
    expect(entries[0].title).toBe("Việc chưa đặt tên");
  });
  it("is empty when nothing is put away", () => {
    expect(buildArchive(src({ tasks: [task("a")] }), { tab: "all", q: "" })).toEqual({ entries: [], counts: { all: 0, task: 0, note: 0, habit: 0, deck: 0 } });
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { SUBJECT_PALETTE } from "@/config/subjects";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";
import type { LearnDoc } from "@/types/learn";
import type { PlanTask } from "@/types/nexus";

const task = (id: string, subjectId: string | null): PlanTask => ({ id, title: id, subjectId, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] });
const s = () => useSubjects.getState();
const made = (name: string) => {
  const r = s().create(name);
  if (!r.ok) throw new Error(r.error);
  return r.subject;
};

beforeEach(() => {
  useSubjects.setState({ subjects: [], migrated: true });
  usePlan.setState({ tasks: [] });
  useLearn.setState({ decks: [], docs: [], log: {} });
});

describe("the subject list", () => {
  it("starts empty", () => {
    expect(s().subjects).toEqual([]);
  });
  it("creates subjects with the palette in turn, and refuses bad names with a clear message", () => {
    const a = made("  Toán  ");
    const b = made("Lý");
    expect([a.name, a.color, b.color]).toEqual(["Toán", SUBJECT_PALETTE[0], SUBJECT_PALETTE[1]]);
    expect(s().create("toán")).toEqual({ ok: false, error: "Đã có môn trùng tên." });
    expect(s().create("")).toEqual({ ok: false, error: "Hãy nhập tên môn." });
    expect(s().create("x".repeat(31))).toEqual({ ok: false, error: "Tên môn tối đa 30 ký tự." });
    expect(s().subjects).toHaveLength(2);
  });
  it("renames (not to a name that is taken) and recolors (palette only)", () => {
    const a = made("A");
    made("B");
    expect(s().rename(a.id, "b")).toEqual({ ok: false, error: "Đã có môn trùng tên." });
    expect(s().rename(a.id, "A2")).toMatchObject({ ok: true, subject: { name: "A2" } });
    expect(s().rename("gone", "x")).toMatchObject({ ok: false });
    expect(s().setColor(a.id, "#000000")).toBe(false);
    expect(s().setColor(a.id, SUBJECT_PALETTE[5])).toBe(true);
    expect(s().subjects[0].color).toBe(SUBJECT_PALETTE[5]);
  });
  it("archives and unarchives without losing anything", () => {
    const a = made("A");
    expect(s().archive(a.id)?.archivedAt).toBeTruthy();
    expect(s().subjects).toHaveLength(1);
    expect(s().unarchive(a.id)?.archivedAt).toBeNull();
  });
});

describe("deleting", () => {
  it("is refused while a task, a deck or a document still uses the subject", () => {
    const a = made("A");
    usePlan.setState({ tasks: [task("t1", a.id)] });
    expect(s().remove(a.id)).toEqual({ ok: false, error: "Môn đang có dữ liệu. Hãy lưu trữ thay vì xóa." });
    usePlan.setState({ tasks: [] });
    useLearn.setState({ docs: [{ id: "f", name: "f.pdf", subjectId: a.id, ext: "PDF", addedAt: 0 } as LearnDoc] });
    expect(s().remove(a.id)).toMatchObject({ ok: false });
    useLearn.setState({ docs: [] });
    useLearn.setState({ decks: [{ id: "d", subjectId: a.id, title: "d", kind: "cards", items: [], lastAt: 0 }] });
    expect(s().remove(a.id)).toMatchObject({ ok: false });
    expect(s().subjects).toHaveLength(1);
  });
  it("removes an unused subject and puts it back where it was on undo", () => {
    made("A");
    const b = made("B");
    made("C");
    const r = s().remove(b.id);
    expect(r.ok).toBe(true);
    expect(s().subjects.map((x) => x.name)).toEqual(["A", "C"]);
    if (r.ok) s().restore(r.removed, r.index);
    expect(s().subjects.map((x) => x.name)).toEqual(["A", "B", "C"]);
    // undoing twice does not duplicate it
    if (r.ok) s().restore(r.removed, r.index);
    expect(s().subjects).toHaveLength(3);
  });
  it("answers not found for a subject that is not there", () => {
    expect(s().remove("gone")).toEqual({ ok: false, error: "Không tìm thấy môn này." });
  });
});

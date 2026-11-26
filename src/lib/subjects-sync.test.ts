import { describe, expect, it } from "vitest";
import { planSubjectSync, remapSubjectIds } from "@/lib/subjects-sync";
import type { Deck, LearnDoc } from "@/types/learn";
import type { PlanTask } from "@/types/nexus";
import type { Subject } from "@/types/subjects";

const subject = (id: string, name: string): Subject => ({ id, name, color: "#7a56c4", archivedAt: null, createdAt: "2026-11-01T00:00:00Z" });
const task = (id: string, subjectId: string | null): PlanTask => ({ id, title: id, subjectId, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] });
const deck = (id: string, subjectId: string | null): Deck => ({ id, subjectId, title: id, kind: "cards", items: [], lastAt: 0 });
const doc = (id: string, subjectId: string | null): LearnDoc => ({ id, name: `${id}.pdf`, subjectId, ext: "PDF", addedAt: 0 });

describe("which local subjects the server already has", () => {
  it("sends the ones it does not have, and recognises a subject by id or by name (any case)", () => {
    const plan = planSubjectSync({
      local: [subject("l1", "Toán"), subject("l2", "Vật lý"), subject("srv-3", "Hóa"), subject("l4", "TIẾNG  anh")],
      server: [subject("srv-3", "Hóa"), subject("srv-9", "Vật Lý"), subject("srv-8", "Tiếng Anh")],
      syncedFor: null,
      userId: "me",
    });
    expect(plan.foreign).toBe(false);
    expect(plan.toImport.map((s) => s.id)).toEqual(["l1"]);
    expect(plan.idMap).toEqual({ l2: "srv-9", l4: "srv-8" });
  });
  it("has nothing to do when the browser is new and the server has everything", () => {
    expect(planSubjectSync({ local: [], server: [subject("a", "A")], syncedFor: null, userId: "me" })).toEqual({ foreign: false, idMap: {}, toImport: [] });
  });
  it("sends everything when the server has nothing yet", () => {
    const plan = planSubjectSync({ local: [subject("l1", "A"), subject("l2", "B")], server: [], syncedFor: "me", userId: "me" });
    expect(plan.toImport).toHaveLength(2);
  });
  it("never imports what a browser holds for somebody else (a shared computer)", () => {
    const plan = planSubjectSync({ local: [subject("l1", "Của người trước"), subject("l2", "Môn")], server: [subject("srv", "Môn")], syncedFor: "someone-else", userId: "me" });
    expect(plan).toEqual({ foreign: true, idMap: {}, toImport: [] });
  });
});

describe("re-pointing data at the new ids", () => {
  const idMap = { old1: "new1", old2: "new2" };
  it("changes the subject of tasks, decks and documents and leaves the rest alone", () => {
    const out = remapSubjectIds(
      { tasks: [task("t1", "old1"), task("t2", null), task("t3", "keep")], decks: [deck("d1", "old2")], docs: [doc("f1", "old1"), doc("f2", null)], log: {} },
      idMap,
    );
    expect(out.tasks?.map((t) => t.subjectId)).toEqual(["new1", null, "keep"]);
    expect(out.decks?.[0].subjectId).toBe("new2");
    expect(out.docs?.map((d) => d.subjectId)).toEqual(["new1", null]);
    expect(out.log).toBeNull();
  });
  it("returns null for what did not change, so nothing is rewritten for nothing", () => {
    const out = remapSubjectIds({ tasks: [task("t1", "keep")], decks: [], docs: [], log: { "100": { keep: { n: 1, right: 1 }, "": { n: 2, right: 1 } } } }, idMap);
    expect(out).toEqual({ tasks: null, decks: null, docs: null, log: null });
  });
  it("re-keys the review history and adds days where two subjects became one", () => {
    const out = remapSubjectIds(
      { tasks: [], decks: [], docs: [], log: { "100": { old1: { n: 3, right: 2 }, new1: { n: 1, right: 1 }, "": { n: 2, right: 1 }, other: { n: 1, right: 0 } } } },
      idMap,
    );
    expect(out.log).toEqual({ "100": { new1: { n: 4, right: 3 }, "": { n: 2, right: 1 }, other: { n: 1, right: 0 } } });
  });
  it("does nothing for an empty map", () => {
    expect(remapSubjectIds({ tasks: [task("t", "x")], decks: [], docs: [], log: {} }, {})).toEqual({ tasks: null, decks: null, docs: null, log: null });
  });
});

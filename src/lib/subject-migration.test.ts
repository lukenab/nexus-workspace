import { describe, expect, it } from "vitest";
import { migrateLegacySubjects, type LegacyData } from "@/lib/subject-migration";

let n = 0;
const makeId = () => `new${++n}`;
const NOW = "2026-11-26T00:00:00.000Z";

const task = (id: string, course?: string) => ({ id, title: id, course, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [] }) as LegacyData["tasks"][number];
const deck = (id: string, subject?: string) => ({ id, subject, title: id, kind: "cards", items: [], lastAt: 0 }) as LegacyData["decks"][number];
const doc = (id: string, subject?: string) => ({ id, subject, name: `${id}.pdf`, ext: "PDF", addedAt: 0 }) as LegacyData["docs"][number];
const empty: LegacyData = { subjects: [], tasks: [], customCourses: [], decks: [], docs: [], log: {} };

describe("turning subject names into subjects", () => {
  it("invents nothing for a person with no subjects in their data", () => {
    const out = migrateLegacySubjects({ ...empty, tasks: [task("t1", ""), task("t2")], decks: [deck("d1", "")] }, makeId, NOW);
    expect(out.subjects).toEqual([]);
    expect(out.tasks.map((t) => t.subjectId)).toEqual([null, null]);
    expect(out.decks[0].subjectId).toBeNull();
  });

  it("makes one subject per name (case and spaces ignored), with the old colors for the default courses, and links everything by id", () => {
    const out = migrateLegacySubjects(
      {
        ...empty,
        tasks: [task("t1", "SWD392"), task("t2", "swd392 "), task("t3", "ABC123"), task("t4", "")],
        customCourses: ["ABC123", "Dự phòng"],
        decks: [deck("d1", "SWD392"), deck("d2", "Tiếng Anh")],
        docs: [doc("f1", "Tiếng Anh"), doc("f2", "")],
      },
      makeId,
      NOW,
    );
    const names = out.subjects.map((s) => s.name);
    expect(names).toEqual(["SWD392", "ABC123", "Dự phòng", "Tiếng Anh"]);
    const id = (name: string) => out.subjects.find((s) => s.name === name)!.id;
    expect(out.subjects[0].color).toBe("#7a56c4");
    expect(out.subjects[3].color).toBe("#b87a12");
    expect(out.subjects.every((s) => s.archivedAt === null && s.createdAt === NOW)).toBe(true);
    expect(out.tasks.map((t) => t.subjectId)).toEqual([id("SWD392"), id("SWD392"), id("ABC123"), null]);
    expect(out.decks.map((d) => d.subjectId)).toEqual([id("SWD392"), id("Tiếng Anh")]);
    expect(out.docs.map((d) => d.subjectId)).toEqual([id("Tiếng Anh"), null]);
    // the old text fields are gone
    expect(out.tasks[0]).not.toHaveProperty("course");
    expect(out.decks[0]).not.toHaveProperty("subject");
    expect(out.docs[0]).not.toHaveProperty("subject");
  });

  it("re-keys the review history from names to ids, adding days that shared a subject", () => {
    const out = migrateLegacySubjects(
      { ...empty, decks: [deck("d1", "SWD392")], log: { "100": { SWD392: { n: 3, right: 2 }, "swd392": { n: 1, right: 1 }, "": { n: 2, right: 1 } } } },
      makeId,
      NOW,
    );
    const id = out.subjects[0].id;
    expect(out.log["100"]).toEqual({ [id]: { n: 4, right: 3 }, "": { n: 2, right: 1 } });
  });

  it("keeps the names that are over 30 characters usable, and leaves already-linked items alone", () => {
    const out = migrateLegacySubjects(
      { ...empty, tasks: [{ ...task("t1", "x".repeat(40)) }, { ...task("t2", "Old"), subjectId: "keep" }], subjects: [] },
      makeId,
      NOW,
    );
    expect(out.subjects.map((s) => [...s.name].length)).toEqual([30]);
    expect(out.tasks[1].subjectId).toBe("keep");
    expect(out.subjects.some((s) => s.name === "Old")).toBe(false);
  });

  it("reuses a subject that already has the name", () => {
    const existing = { id: "s-existing", name: "Toán", color: "#3a8a5a", archivedAt: null, createdAt: NOW };
    const out = migrateLegacySubjects({ ...empty, subjects: [existing], tasks: [task("t1", "TOÁN")] }, makeId, NOW);
    expect(out.subjects).toEqual([existing]);
    expect(out.tasks[0].subjectId).toBe("s-existing");
  });
});

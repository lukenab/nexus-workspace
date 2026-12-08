import { LEGACY_SUBJECT_COLORS, SUBJECT_NAME_MAX } from "@/config/subjects";
import { nextSubjectColor, normalizeSubjectName } from "@/lib/subjects";
import type { Deck, LearnDoc, ReviewLog } from "@/types/learn";
import type { PlanTask } from "@/types/nexus";
import type { Subject } from "@/types/subjects";

/** Before the subject list, a task, deck or document carried the subject as plain text. */
type Legacy<T> = Omit<T, "subjectId"> & { subjectId?: string | null; course?: string; subject?: string };

export type LegacyData = {
  subjects: Subject[];
  tasks: Legacy<PlanTask>[];
  /** The courses added with the old "+ Môn mới…". */
  customCourses: string[];
  decks: Legacy<Deck>[];
  docs: Legacy<LearnDoc>[];
  log: ReviewLog;
};

export type MigratedData = {
  subjects: Subject[];
  tasks: PlanTask[];
  decks: Deck[];
  docs: LearnDoc[];
  log: ReviewLog;
};

const keyOf = (name: string) => normalizeSubjectName(name).normalize("NFC").toLowerCase();

/**
 * Turns the subjects that exist as plain names (in tasks, decks, documents, the review history and the old list of added
 * courses) into real subjects, and points everything at them by id. Nothing is invented: a person with no subjects in
 * their data ends with an empty list. Names that differ only in case become one subject. Safe to run again: items that
 * already have a `subjectId` are left alone, and `makeId` only matters for names that are new.
 */
export function migrateLegacySubjects(data: LegacyData, makeId: () => string, nowIso: string): MigratedData {
  const subjects = [...data.subjects];
  const idByKey = new Map<string, string>(subjects.map((s) => [keyOf(s.name), s.id]));

  /** The id for a legacy name, creating the subject on first sight ("" and blanks mean no subject). */
  const idFor = (raw: string | undefined): string | null => {
    const name = [...normalizeSubjectName(raw ?? "")].slice(0, SUBJECT_NAME_MAX).join("");
    if (!name) return null;
    if (subjects.some((s) => s.id === name)) return name; // already an id
    const known = idByKey.get(keyOf(name));
    if (known) return known;
    const subject: Subject = {
      id: makeId(),
      name,
      color: LEGACY_SUBJECT_COLORS[name] ?? nextSubjectColor(subjects.length),
      archivedAt: null,
      createdAt: nowIso,
    };
    subjects.push(subject);
    idByKey.set(keyOf(name), subject.id);
    return subject.id;
  };

  // Walk the data in a stable order so the colors and the order of the list are the same on every device.
  data.tasks.forEach((t) => t.subjectId === undefined && idFor(t.course));
  data.customCourses.forEach((c) => idFor(c));
  data.decks.forEach((d) => d.subjectId === undefined && idFor(d.subject));
  data.docs.forEach((d) => d.subjectId === undefined && idFor(d.subject));

  const tasks = data.tasks.map((t): PlanTask => {
    const { course, subjectId, ...rest } = t;
    return { ...rest, subjectId: subjectId !== undefined ? subjectId : idFor(course) };
  });
  const decks = data.decks.map((d): Deck => {
    const { subject, subjectId, ...rest } = d;
    return { ...rest, subjectId: subjectId !== undefined ? subjectId : idFor(subject) };
  });
  const docs = data.docs.map((d): LearnDoc => {
    const { subject, subjectId, ...rest } = d;
    return { ...rest, subjectId: subjectId !== undefined ? subjectId : idFor(subject) };
  });

  // The review history was keyed by subject name; it is keyed by id now ("" = none).
  const log: ReviewLog = {};
  for (const [day, bySubject] of Object.entries(data.log)) {
    const next: Record<string, { n: number; right: number; fresh?: number }> = {};
    for (const [name, tally] of Object.entries(bySubject)) {
      const id = idFor(name) ?? "";
      const t = next[id] ?? { n: 0, right: 0 };
      next[id] = { n: t.n + tally.n, right: t.right + tally.right, ...((t.fresh ?? 0) + (tally.fresh ?? 0) > 0 ? { fresh: (t.fresh ?? 0) + (tally.fresh ?? 0) } : {}) };
    }
    log[day] = next;
  }

  return { subjects, tasks, decks, docs, log };
}

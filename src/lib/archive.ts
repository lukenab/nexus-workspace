import { ARCHIVE_COPY, ARCHIVE_PURGE_AFTER_MS } from "@/config/archive";
import { matchesQuery } from "@/lib/learn";
import type { Deck } from "@/types/learn";
import type { Habit } from "@/types/habits";
import type { Note, NoteCategory, PlanTask } from "@/types/nexus";
import type { Subject } from "@/types/subjects";

export type ArchiveType = "task" | "note" | "habit" | "deck";
export type ArchiveTab = "all" | ArchiveType;

/** What every item that can be put away carries. */
export type Lifecycle = { archivedAt?: string | null; deletedAt?: string | null };

/** In use: not put away and not deleted. Every page, search and statistic reads only these. */
export const isLive = (x: Lifecycle) => !x.archivedAt && !x.deletedAt;
/** Put away (and not deleted): what the Lưu trữ page lists. */
export const isArchived = (x: Lifecycle) => Boolean(x.archivedAt) && !x.deletedAt;
/** The items still in use. One place, so no page forgets to hide the archived ones. */
export const live = <T extends Lifecycle>(items: T[]): T[] => items.filter(isLive);

export type ArchiveEntry = { type: ArchiveType; id: string; title: string; sub: string; archivedAt: string };

export type ArchiveSource = {
  tasks: PlanTask[];
  notes: Note[];
  habits: Habit[];
  decks: Deck[];
  categories: NoteCategory[];
  subjects: Subject[];
};

const habitDays = (h: Habit) => (h.days.length === 7 ? "Mỗi ngày" : `${h.days.length} ngày/tuần`);

/**
 * The Lưu trữ list: the archived items of the four kinds, newest archived first, with a line under each title worked out now
 * (so a renamed subject shows its new name). `counts` are for the tabs and ignore the search. `q` matches titles, ignoring
 * case and accents.
 */
export function buildArchive(src: ArchiveSource, filter: { tab: ArchiveTab; q: string }): { entries: ArchiveEntry[]; counts: Record<ArchiveTab, number> } {
  const subjectName = (id: string | null) => src.subjects.find((s) => s.id === id)?.name ?? null;
  const all: ArchiveEntry[] = [];

  for (const t of src.tasks.filter(isArchived)) {
    const done = t.status === "done" ? " · Đã hoàn thành" : "";
    all.push({ type: "task", id: t.id, title: t.title || ARCHIVE_COPY.untitled.task, sub: `${subjectName(t.subjectId) ?? "Việc"}${done}`, archivedAt: t.archivedAt! });
  }
  for (const n of src.notes.filter(isArchived)) {
    const cat = src.categories.find((c) => c.id === n.cat)?.name ?? "Hộp thư";
    all.push({ type: "note", id: n.id, title: n.title || ARCHIVE_COPY.untitled.note, sub: `Ghi chú · ${cat}`, archivedAt: n.archivedAt! });
  }
  for (const h of src.habits.filter(isArchived)) {
    all.push({ type: "habit", id: h.id, title: h.name || ARCHIVE_COPY.untitled.habit, sub: `Thói quen · ${habitDays(h)}`, archivedAt: h.archivedAt! });
  }
  for (const d of src.decks.filter(isArchived)) {
    all.push({ type: "deck", id: d.id, title: d.title || ARCHIVE_COPY.untitled.deck, sub: `${subjectName(d.subjectId) ?? "Không có môn"} · ${d.items.length} mục`, archivedAt: d.archivedAt! });
  }

  const count = (type: ArchiveType) => all.filter((e) => e.type === type).length;
  const counts: Record<ArchiveTab, number> = { all: all.length, task: count("task"), note: count("note"), habit: count("habit"), deck: count("deck") };

  const q = filter.q.trim();
  const entries = all
    .filter((e) => filter.tab === "all" || e.type === filter.tab)
    .filter((e) => !q || matchesQuery(e.title, q))
    .sort((a, b) => (a.archivedAt < b.archivedAt ? 1 : a.archivedAt > b.archivedAt ? -1 : a.id < b.id ? -1 : 1));
  return { entries, counts };
}

/** Has a deleted item waited long enough to be wiped for good? */
export const isExpired = (x: Lifecycle, nowMs: number) => Boolean(x.deletedAt) && nowMs - Date.parse(x.deletedAt!) >= ARCHIVE_PURGE_AFTER_MS;

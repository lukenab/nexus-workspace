import { ARCHIVE_COPY, ARCHIVE_PURGE_AFTER_MS, ARCHIVE_UNDO_GRACE_MS, ARCHIVE_UNDO_MS } from "@/config/archive";
import { isArchived, isLive, type ArchiveType, type Lifecycle } from "@/lib/archive";
import { useHabits } from "@/stores/habits-store";
import { useLearn } from "@/stores/learn-store";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";

/** One item of any of the four kinds, seen through the little they share. */
type Found = { item: Lifecycle; title: string; set: (patch: Pick<Lifecycle, "archivedAt" | "deletedAt">) => void };

function find(type: ArchiveType, id: string): Found | null {
  const untitled = ARCHIVE_COPY.untitled[type];
  if (type === "task") {
    const t = usePlan.getState().tasks.find((x) => x.id === id);
    return t ? { item: t, title: t.title || untitled, set: (p) => usePlan.getState().setLifecycle(id, p) } : null;
  }
  if (type === "note") {
    const n = useNotes.getState().notes.find((x) => x.id === id);
    return n ? { item: n, title: n.title || untitled, set: (p) => useNotes.getState().setLifecycle(id, p) } : null;
  }
  if (type === "habit") {
    const h = useHabits.getState().habits.find((x) => x.id === id);
    return h ? { item: h, title: h.name || untitled, set: (p) => useHabits.getState().setLifecycle(id, p) } : null;
  }
  const d = useLearn.getState().decks.find((x) => x.id === id);
  return d ? { item: d, title: d.title || untitled, set: (p) => useLearn.getState().setLifecycle(id, p) } : null;
}

/** Puts an item in the archive. Returns its title, or null when it is not there or is already put away. */
export function archiveItem(type: ArchiveType, id: string, nowMs = Date.now()): string | null {
  const f = find(type, id);
  if (!f || !isLive(f.item)) return null;
  f.set({ archivedAt: new Date(nowMs).toISOString() });
  return f.title;
}

/** Brings an archived item back exactly as it was. Returns its title, or null when it is not archived. */
export function restoreItem(type: ArchiveType, id: string): string | null {
  const f = find(type, id);
  if (!f || !isArchived(f.item)) return null;
  f.set({ archivedAt: null });
  return f.title;
}

/** "Xóa vĩnh viễn": hides the item at once and marks it to be wiped; only an archived item can be deleted. Returns its title. */
export function deleteItem(type: ArchiveType, id: string, nowMs = Date.now()): string | null {
  const f = find(type, id);
  if (!f || !isArchived(f.item)) return null;
  f.set({ deletedAt: new Date(nowMs).toISOString() });
  return f.title;
}

/** Undoes a delete while it is still recent (a bit longer than the notice stays, like the server). Returns its title. */
export function undoDelete(type: ArchiveType, id: string, nowMs = Date.now()): string | null {
  const f = find(type, id);
  if (!f?.item.deletedAt || nowMs - Date.parse(f.item.deletedAt) > ARCHIVE_UNDO_GRACE_MS) return null;
  f.set({ deletedAt: null });
  return f.title;
}

/** Wipes for good what was deleted more than 24 hours ago (run once when the app starts; the server does the same daily). */
export function purgeExpired(nowMs = Date.now()): number {
  const cutoff = nowMs - ARCHIVE_PURGE_AFTER_MS;
  const tasks = usePlan.getState().purgeDeleted(cutoff);
  const notes = useNotes.getState().purgeDeleted(cutoff);
  const habits = useHabits.getState().purgeDeleted(cutoff);
  const decks = useLearn.getState().purgeDeleted(cutoff);
  if (notes.length) {
    // a task must not keep pointing at a note that no longer exists
    usePlan.setState((s) => ({ tasks: s.tasks.map((t) => (t.links.some((l) => notes.includes(l)) ? { ...t, links: t.links.filter((l) => !notes.includes(l)) } : t)) }));
  }
  return tasks.length + notes.length + habits.length + decks.length;
}

/** The Lưu trữ buttons of the other pages: archive, then a notice with "Hoàn tác" (which restores quietly: no second notice). */
export function archiveWithUndo(type: ArchiveType, id: string): boolean {
  const title = archiveItem(type, id);
  if (title === null) return false;
  useUi.getState().notify(ARCHIVE_COPY.archived(title), ARCHIVE_UNDO_MS, { label: ARCHIVE_COPY.undo, run: () => void restoreItem(type, id) });
  return true;
}

/**
 * The delete button of a page that shows a live item (the note editor): it goes to Lưu trữ and is marked deleted in one step, with a
 * notice and "Hoàn tác" that puts it back where it was. The server wipes it for good after 24 hours, like "Xóa vĩnh viễn" in Lưu trữ.
 */
export function deleteWithUndo(type: ArchiveType, id: string): boolean {
  const wasLive = archiveItem(type, id) !== null;
  const title = deleteItem(type, id);
  if (title === null) {
    if (wasLive) restoreItem(type, id);
    return false;
  }
  useUi.getState().notify(ARCHIVE_COPY.removed(title), ARCHIVE_UNDO_MS, {
    label: ARCHIVE_COPY.undo,
    run: () => {
      undoDelete(type, id);
      if (wasLive) restoreItem(type, id);
    },
  });
  return true;
}

/** The same as archiveWithUndo for several tasks: one notice, and "Hoàn tác" puts them all back. Returns how many were put away. */
export function archiveManyWithUndo(type: ArchiveType, ids: string[]): number {
  const done = ids.filter((id) => archiveItem(type, id) !== null);
  if (done.length === 0) return 0;
  if (done.length === 1) {
    const only = done[0];
    useUi.getState().notify(ARCHIVE_COPY.archived(find(type, only)?.title ?? ""), ARCHIVE_UNDO_MS, { label: ARCHIVE_COPY.undo, run: () => void restoreItem(type, only) });
    return 1;
  }
  useUi.getState().notify(ARCHIVE_COPY.archivedMany(done.length), ARCHIVE_UNDO_MS, { label: ARCHIVE_COPY.undo, run: () => done.forEach((id) => void restoreItem(type, id)) });
  return done.length;
}

/** The same as deleteWithUndo for several tasks: one notice, and "Hoàn tác" puts them all back. Returns how many were deleted. */
export function deleteManyWithUndo(type: ArchiveType, ids: string[]): number {
  const gone: { id: string; wasLive: boolean; title: string }[] = [];
  for (const id of ids) {
    const wasLive = archiveItem(type, id) !== null;
    const title = deleteItem(type, id);
    if (title === null) {
      if (wasLive) restoreItem(type, id);
      continue;
    }
    gone.push({ id, wasLive, title });
  }
  if (gone.length === 0) return 0;
  const undo = () =>
    gone.forEach(({ id, wasLive }) => {
      undoDelete(type, id);
      if (wasLive) restoreItem(type, id);
    });
  useUi.getState().notify(gone.length === 1 ? ARCHIVE_COPY.removed(gone[0].title) : ARCHIVE_COPY.removedMany(gone.length), ARCHIVE_UNDO_MS, { label: ARCHIVE_COPY.undo, run: undo });
  return gone.length;
}

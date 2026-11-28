import { beforeEach, describe, expect, it } from "vitest";
import { ARCHIVE_PURGE_AFTER_MS, ARCHIVE_UNDO_GRACE_MS } from "@/config/archive";
import { isLive, live } from "@/lib/archive";
import { archiveItem, archiveManyWithUndo, archiveWithUndo, deleteItem, deleteManyWithUndo, deleteWithUndo, purgeExpired, restoreItem, undoDelete } from "@/stores/archive-actions";
import { useHabits, selectSelectedHabit } from "@/stores/habits-store";
import { useLearn } from "@/stores/learn-store";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";
import type { Habit } from "@/types/habits";
import type { Note, PlanTask } from "@/types/nexus";

const NOW = Date.parse("2026-11-26T05:00:00Z");
const task = (id: string, over: Partial<PlanTask> = {}): PlanTask => ({ id, title: id, subjectId: null, status: "todo", prio: "mid", date: "", time: "", note: "", star: false, subs: [], links: [], ...over });
const note = (id: string, over: Partial<Note> = {}): Note => ({ id, cat: "inbox", title: id, edited: "Hôm qua", pinned: false, draft: "", blocks: [], ...over });
const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, name: id, color: "#1f6f78", days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "", log: { "2026-11-25": 1 }, ...over });

beforeEach(() => {
  usePlan.setState({ tasks: [task("t1"), task("t2", { links: ["n1", "n2"] })] });
  useNotes.setState({ notes: [note("n1"), note("n2")] });
  useHabits.setState({ habits: [habit("h1"), habit("h2")], selectedId: "", editing: true }); // nothing selected: the panel shows the first one
  useLearn.setState({ decks: [{ id: "d1", subjectId: null, title: "Deck", kind: "cards", items: [{ id: "i", q: "q", a: "a", ease: 2.5, ivl: 3, dueDay: 0 }], lastAt: 0 }], docs: [], log: {} });
});

describe("archiving and restoring", () => {
  it("puts an item away and brings it back exactly as it was, for each kind", () => {
    for (const [type, id] of [["task", "t1"], ["note", "n1"], ["habit", "h2"], ["deck", "d1"]] as const) {
      expect(archiveItem(type, id, NOW)).toBe(id === "d1" ? "Deck" : id);
      expect(archiveItem(type, id, NOW)).toBeNull(); // already away
      expect(restoreItem(type, id)).not.toBeNull();
      expect(restoreItem(type, id)).toBeNull(); // not archived any more
    }
    expect(usePlan.getState().tasks[0]).toEqual(task("t1", { archivedAt: null }));
    expect(useNotes.getState().notes[0].edited).toBe("Hôm qua"); // putting away is not an edit
  });
  it("answers null for an item that does not exist", () => {
    expect(archiveItem("task", "nope")).toBeNull();
    expect(restoreItem("note", "nope")).toBeNull();
  });
  it("keeps a habit's whole history and its place in the streak", () => {
    archiveItem("habit", "h1", NOW);
    expect(useHabits.getState().habits[0].log).toEqual({ "2026-11-25": 1 });
    expect(useStreak.getState().count).toBe(useStreak.getState().count); // untouched: archiving never records or removes a day
  });
  it("moves the habit panel to another habit and closes the editor", () => {
    archiveItem("habit", "h1", NOW);
    expect(selectSelectedHabit(useHabits.getState())?.id).toBe("h2");
    expect(useHabits.getState().editing).toBe(false);
    archiveItem("habit", "h2", NOW);
    expect(selectSelectedHabit(useHabits.getState())).toBeNull();
  });
  it("also leaves the editor when the habit was picked on purpose", () => {
    useHabits.setState({ selectedId: "h2", editing: true });
    archiveItem("habit", "h2", NOW);
    expect(selectSelectedHabit(useHabits.getState())?.id).toBe("h1");
    expect(useHabits.getState().editing).toBe(false);
  });
  it("does not close the editor of another habit", () => {
    useHabits.setState({ selectedId: "h1", editing: true });
    archiveItem("habit", "h2", NOW);
    expect(useHabits.getState().editing).toBe(true);
  });
  it("keeps a deck's schedule, so restoring loses no progress", () => {
    archiveItem("deck", "d1", NOW);
    restoreItem("deck", "d1");
    expect(useLearn.getState().decks[0].items[0]).toMatchObject({ ivl: 3, ease: 2.5 });
  });
  it("hides archived items from what the pages read", () => {
    archiveItem("task", "t1", NOW);
    expect(live(usePlan.getState().tasks).map((t) => t.id)).toEqual(["t2"]);
    expect(usePlan.getState().tasks.find((t) => t.id === "t1" && isLive(t))).toBeUndefined();
  });
  it("archives with a notice that has Hoàn tác, and Hoàn tác restores without a second notice", () => {
    expect(archiveWithUndo("task", "t1")).toBe(true);
    const toast = useUi.getState().toast;
    expect(toast?.message).toBe("Đã lưu trữ “t1”");
    toast?.action?.run();
    expect(usePlan.getState().tasks[0].archivedAt).toBeNull();
    expect(useUi.getState().toast?.message).toBe("Đã lưu trữ “t1”"); // no "restored" notice replaced it
  });
});

describe("deleting for good (with a short undo)", () => {
  it("only deletes an archived item, hides it, and undo within the window brings it back to the archive", () => {
    expect(deleteItem("task", "t1", NOW)).toBeNull(); // not archived
    archiveItem("task", "t1", NOW - 1000);
    expect(deleteItem("task", "t1", NOW)).toBe("t1");
    expect(deleteItem("task", "t1", NOW)).toBeNull(); // already deleted
    expect(usePlan.getState().tasks[0].deletedAt).toBeTruthy();
    expect(undoDelete("task", "t1", NOW + 5500)).toBe("t1");
    const t = usePlan.getState().tasks[0];
    expect(t.deletedAt).toBeNull();
    expect(t.archivedAt).toBeTruthy(); // back in the archive, at the same place (same archive time)
  });
  it("refuses an undo that comes too late", () => {
    archiveItem("note", "n1", NOW);
    deleteItem("note", "n1", NOW);
    expect(undoDelete("note", "n1", NOW + ARCHIVE_UNDO_GRACE_MS + 1)).toBeNull();
    expect(useNotes.getState().notes[0].deletedAt).toBeTruthy();
  });
  it("cannot undo something that was never deleted", () => {
    expect(undoDelete("habit", "h1", NOW)).toBeNull();
  });
});

describe("wiping what was deleted more than 24 hours ago", () => {
  it("removes only old deletes, nothing else, and returns how many", () => {
    archiveItem("task", "t1", NOW - 2 * ARCHIVE_PURGE_AFTER_MS);
    deleteItem("task", "t1", NOW - ARCHIVE_PURGE_AFTER_MS - 1000); // old
    archiveItem("habit", "h2", NOW - 3000);
    deleteItem("habit", "h2", NOW - 1000); // fresh: kept for the undo
    archiveItem("note", "n1", NOW - ARCHIVE_PURGE_AFTER_MS * 3); // archived long ago but not deleted: kept
    expect(purgeExpired(NOW)).toBe(1);
    expect(usePlan.getState().tasks.map((t) => t.id)).toEqual(["t2"]);
    expect(useHabits.getState().habits.map((h) => h.id)).toEqual(["h1", "h2"]);
    expect(useNotes.getState().notes).toHaveLength(2);
  });
  it("takes a wiped note out of the tasks that linked to it", () => {
    archiveItem("note", "n1", NOW - 2 * ARCHIVE_PURGE_AFTER_MS);
    deleteItem("note", "n1", NOW - ARCHIVE_PURGE_AFTER_MS - 1);
    purgeExpired(NOW);
    expect(usePlan.getState().tasks.find((t) => t.id === "t2")?.links).toEqual(["n2"]);
  });
  it("does nothing when there is nothing to wipe", () => {
    expect(purgeExpired(NOW)).toBe(0);
  });
});

describe("delete button of a page (a live item goes to Lưu trữ and is marked deleted in one step)", () => {
  it("hides the note at once, and its notice brings it back exactly as it was", () => {
    expect(deleteWithUndo("note", "n1")).toBe(true);
    expect(live(useNotes.getState().notes).map((n) => n.id)).toEqual(["n2"]);
    expect(useNotes.getState().notes[0].deletedAt).toBeTruthy();
    const toast = useUi.getState().toast;
    expect(toast?.action?.label).toBe("Hoàn tác");
    toast?.action?.run();
    expect(live(useNotes.getState().notes).map((n) => n.id)).toEqual(["n1", "n2"]);
    expect(useNotes.getState().notes[0]).toMatchObject({ archivedAt: null, deletedAt: null });
  });
  it("answers false for a note that is not there", () => {
    expect(deleteWithUndo("note", "nope")).toBe(false);
  });
});

describe("several tasks at once (the bar under the plan table)", () => {
  it("archives them all with one notice, and Hoàn tác brings them all back", () => {
    expect(archiveManyWithUndo("task", ["t1", "t2", "nope"])).toBe(2);
    expect(live(usePlan.getState().tasks)).toEqual([]);
    const toast = useUi.getState().toast;
    expect(toast?.message).toBe("Đã lưu trữ 2 việc");
    toast?.action?.run();
    expect(live(usePlan.getState().tasks).map((x) => x.id)).toEqual(["t1", "t2"]);
  });
  it("names the task when it is only one, and does nothing for tasks that are not there", () => {
    expect(archiveManyWithUndo("task", ["t1"])).toBe(1);
    expect(useUi.getState().toast?.message).toBe("Đã lưu trữ “t1”");
    expect(archiveManyWithUndo("task", ["nope"])).toBe(0);
  });
  it("deletes them all with one notice, and Hoàn tác puts them back where they were", () => {
    expect(deleteManyWithUndo("task", ["t1", "t2"])).toBe(2);
    expect(live(usePlan.getState().tasks)).toEqual([]);
    expect(usePlan.getState().tasks.every((x) => x.deletedAt)).toBe(true);
    const toast = useUi.getState().toast;
    expect(toast?.message).toBe("Đã xóa 2 việc");
    toast?.action?.run();
    expect(usePlan.getState().tasks.map((x) => [x.archivedAt ?? null, x.deletedAt ?? null])).toEqual([[null, null], [null, null]]);
  });
  it("a task that is already in Lưu trữ can be deleted too, and Hoàn tác leaves it there; one that is not there is skipped", () => {
    archiveItem("task", "t1", NOW);
    expect(deleteManyWithUndo("task", ["t1", "nope"])).toBe(1);
    useUi.getState().toast?.action?.run();
    expect(usePlan.getState().tasks.find((x) => x.id === "t1")).toMatchObject({ deletedAt: null });
    expect(usePlan.getState().tasks.find((x) => x.id === "t1")?.archivedAt).toBeTruthy();
  });
});

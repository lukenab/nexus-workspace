import { beforeEach, describe, expect, it } from "vitest";
import { ALL_NOTES, CATEGORY_COPY, INBOX_CATEGORY } from "@/config/notes";
import { useNotes } from "@/stores/notes-store";
import type { Note } from "@/types/nexus";

const note = (id: string, cat: string, over: Partial<Note> = {}): Note => ({ id, cat, title: id, edited: "Hôm qua", pinned: false, draft: "", blocks: [], ...over });
const cats = [INBOX_CATEGORY, { id: "a", name: "Môn A", color: "#111111" }, { id: "b", name: "Môn B", color: "#222222" }];

beforeEach(() => {
  useNotes.setState({ categories: cats, notes: [note("n1", "a"), note("n2", "a", { archivedAt: "2026-11-01T00:00:00.000Z" }), note("n3", "b")], selectedCat: "a", seeded: true, remote: false });
});

describe("renaming a category", () => {
  it("trims, saves, and leaves its notes where they are", () => {
    expect(useNotes.getState().renameCategory("a", "  Toán  ")).toBeNull();
    expect(useNotes.getState().categories.find((c) => c.id === "a")?.name).toBe("Toán");
    expect(useNotes.getState().notes.filter((n) => n.cat === "a")).toHaveLength(2);
  });
  it("says what is wrong with an empty name, a long one, Hộp thư and a name another category has", () => {
    const rename = useNotes.getState().renameCategory;
    expect(rename("a", "   ")).toBe(CATEGORY_COPY.emptyName);
    expect(rename("a", "x".repeat(41))).toBe(CATEGORY_COPY.tooLong(40));
    expect(rename("a", "hộp THƯ")).toBe(CATEGORY_COPY.reserved);
    expect(rename("a", "môn b")).toBe(CATEGORY_COPY.taken);
    expect(rename("a", "MÔN A")).toBeNull(); // its own name in another case is fine
    expect(useNotes.getState().categories.find((c) => c.id === "b")?.name).toBe("Môn B");
  });
  it("does not rename Hộp thư", () => {
    useNotes.getState().renameCategory("inbox", "Khác");
    expect(useNotes.getState().categories[0].name).toBe("Hộp thư");
  });
});

describe("deleting a category", () => {
  it("moves every note of it (put away ones too) to Hộp thư, keeps the others, and drops the selection back to all notes", () => {
    const removed = useNotes.getState().removeCategory("a");
    expect(removed).toMatchObject({ index: 1, noteIds: ["n1", "n2"], category: { id: "a" } });
    const s = useNotes.getState();
    expect(s.categories.map((c) => c.id)).toEqual(["inbox", "b"]);
    expect(s.notes.map((n) => [n.id, n.cat])).toEqual([["n1", "inbox"], ["n2", "inbox"], ["n3", "b"]]);
    expect(s.selectedCat).toBe(ALL_NOTES.id);
    expect(s.notes[0].edited).toBe("Hôm qua"); // moving a note because its category went is not an edit
  });
  it("cannot delete Hộp thư or a category that is not there", () => {
    expect(useNotes.getState().removeCategory("inbox")).toBeNull();
    expect(useNotes.getState().removeCategory("zzz")).toBeNull();
    expect(useNotes.getState().categories).toHaveLength(3);
  });
  it("is undone: the category comes back in its place with the notes it had, and not twice", () => {
    useNotes.getState().updateNote("n3", { title: "ở Hộp thư từ đầu" });
    const removed = useNotes.getState().removeCategory("a")!;
    useNotes.getState().restoreCategory(removed);
    useNotes.getState().restoreCategory(removed);
    const s = useNotes.getState();
    expect(s.categories.map((c) => c.id)).toEqual(["inbox", "a", "b"]);
    expect(s.notes.filter((n) => n.cat === "a").map((n) => n.id)).toEqual(["n1", "n2"]);
  });
});

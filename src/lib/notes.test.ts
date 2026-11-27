import { describe, expect, it } from "vitest";
import { noteToText } from "@/lib/notes";
import type { Note } from "@/types/nexus";

const note = (over: Partial<Note>): Note => ({ id: "n", cat: "c", title: "", edited: "", pinned: false, draft: "", blocks: [], ...over });

describe("the text of a note, for making cards", () => {
  it("is the title, then each block, with a to-do list as lines", () => {
    const text = noteToText(note({ title: " Design Pattern ", blocks: [{ k: "h", text: "Singleton" }, { k: "p", text: "Một thể hiện duy nhất." }, { k: "check", items: [{ t: "Đọc chương 3", done: true }, { t: "Làm bài", done: false }] }, { k: "p", text: "   " }] }));
    expect(text).toBe("# Design Pattern\n\nSingleton\n\nMột thể hiện duy nhất.\n\n- [x] Đọc chương 3\n- [ ] Làm bài");
  });
  it("is empty for a note with nothing in it", () => {
    expect(noteToText(note({}))).toBe("");
    expect(noteToText(note({ blocks: [{ k: "p", text: " " }] }))).toBe("");
  });
});

import { INBOX_ID, NOTE_MESSAGES } from "@/config/notes";
import type { Note, NoteCategory } from "@/types/nexus";

/** First paragraph, else the "Viết tiếp" draft, else a placeholder. */
export function notePreview(n: Note): string {
  const p = n.blocks.find((b) => b.k === "p" && b.text);
  return p && p.k === "p" ? p.text : n.draft || NOTE_MESSAGES.noContent;
}

export function categoryOf(categories: NoteCategory[], id: string): NoteCategory {
  return (
    categories.find((c) => c.id === id) ??
    categories.find((c) => c.id === INBOX_ID) ?? { id: INBOX_ID, name: "Hộp thư", color: "#8a9592" }
  );
}

/** Notes in a category ("all" = every note) matching the search query. */
export function filterNotes(notes: Note[], cat: string, query: string): Note[] {
  const q = query.trim().toLowerCase();
  return notes.filter(
    (n) => (cat === "all" || n.cat === cat) && (!q || `${n.title} ${notePreview(n)}`.toLowerCase().includes(q)),
  );
}

/** The text of a note, for making cards from it: the title, then each block (a to-do list as "- [x] …" lines). */
export function noteToText(n: Note): string {
  const parts: string[] = [];
  if (n.title.trim()) parts.push(`# ${n.title.trim()}`);
  for (const b of n.blocks) {
    if (b.k === "check") parts.push(b.items.map((i) => `- [${i.done ? "x" : " "}] ${i.t}`).join("\n"));
    else if (b.text.trim()) parts.push(b.text.trim());
  }
  return parts.join("\n\n").trim();
}

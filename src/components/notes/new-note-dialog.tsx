"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ALL_NOTES, INBOX_ID, NOTE_MESSAGES, NOTE_TEMPLATE_ORDER, NOTE_TEMPLATES, TOOLBAR_COPY } from "@/config/notes";
import { categoryOf } from "@/lib/notes";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";
import type { NoteTemplateId } from "@/types/nexus";

const fieldClass = "min-h-10 rounded-xl border border-card-line bg-card px-3 text-sm text-ink";

/** "Ghi chú mới": Tiêu đề → Mẫu, then opens the editor. The Mục is asked only on "Tất cả ghi chú"; inside a mục the note goes in that mục. */
export function NewNoteDialog({ onCreated }: { onCreated: (id: string) => void }) {
  const open = useNotes((s) => s.newNoteOpen);
  const close = useNotes((s) => s.closeNewNote);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent aria-labelledby="nx-nn-h" className="w-[min(480px,calc(100%-48px))] gap-3.5 px-6 py-[22px]">
        {open && <NewNoteForm onCreated={onCreated} onCancel={close} />}
      </DialogContent>
    </Dialog>
  );
}

function NewNoteForm({ onCreated, onCancel }: { onCreated: (id: string) => void; onCancel: () => void }) {
  const categories = useNotes((s) => s.categories);
  const selected = useNotes((s) => s.selectedCat);
  const createNote = useNotes((s) => s.createNote);
  const notify = useUi((s) => s.notify);
  // Fresh state each time the dialog opens (this form mounts with it).
  const inAll = selected === ALL_NOTES.id;
  const [cat, setCat] = useState(inAll ? INBOX_ID : selected);
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<NoteTemplateId>("blank");

  const create = () => {
    if (!title.trim()) {
      notify(NOTE_MESSAGES.needTitle);
      return;
    }
    onCreated(createNote({ cat, title: title.trim(), template }));
  };

  return (
    <>
      <DialogTitle id="nx-nn-h" className="m-0 text-xl font-extrabold">
        Ghi chú mới
      </DialogTitle>
      {inAll ? (
        <>
          <label htmlFor="nx-nn-cat" className="text-sm font-bold">
            Mục
          </label>
          <select id="nx-nn-cat" value={cat} onChange={(e) => setCat(e.target.value)} className={fieldClass}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </>
      ) : (
        <p className="m-0 text-[13px] text-muted">{TOOLBAR_COPY.inCategory(categoryOf(categories, cat).name)}</p>
      )}
      <label htmlFor="nx-nn-title" className="text-sm font-bold">
        Tiêu đề
      </label>
      <input
        id="nx-nn-title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && create()}
        placeholder="Ví dụ: Bài 5: React hooks"
        className={fieldClass}
      />
      <span id="nx-nn-tpl" className="text-sm font-bold">
        Mẫu
      </span>
      <div role="group" aria-labelledby="nx-nn-tpl" className="flex flex-wrap gap-1.5">
        {NOTE_TEMPLATE_ORDER.map((id) => (
          <Button
            key={id}
            variant="segment"
            aria-pressed={template === id}
            onClick={() => setTemplate(id)}
            className="min-h-9 rounded-[18px] px-3"
          >
            {NOTE_TEMPLATES[id].label}
          </Button>
        ))}
      </div>
      <div className="mt-1 flex justify-end gap-2">
        <Button size="sm" className="px-3.5" onClick={onCancel}>
          Hủy
        </Button>
        <Button variant="primary" size="sm" className="px-4" onClick={create}>
          Tạo ghi chú
        </Button>
      </div>
    </>
  );
}

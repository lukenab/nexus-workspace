"use client";

import { ARCHIVE_COPY } from "@/config/archive";
import { archiveWithUndo } from "@/stores/archive-actions";
import { useMemo } from "react";
import { live } from "@/lib/archive";
import Link from "next/link";
import { CheckItem } from "@/components/check-item";
import { Icon } from "@/components/icon";
import { catStyle } from "@/components/notes/category-nav";
import { Button, buttonVariants } from "@/components/ui/button";
import { NOTE_ICONS, NOTE_MESSAGES } from "@/config/notes";
import { PLAN_ICONS } from "@/config/plan";
import { hrefWithParam } from "@/hooks/use-url-param";
import { categoryOf } from "@/lib/notes";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import type { Note, NoteBlock } from "@/types/nexus";

/**
 * Block view of a note. This stage only renders blocks, ticks checklists,
 * edits the title and keeps the "Viết tiếp" draft (a block editor comes later).
 */
export function NoteEditor({ note, onBack }: { note: Note; onBack: () => void }) {
  const categories = useNotes((s) => s.categories);
  const updateNote = useNotes((s) => s.updateNote);
  const toggleCheck = useNotes((s) => s.toggleCheck);
  const allTasks = usePlan((s) => s.tasks);
  const tasks = useMemo(() => live(allTasks), [allTasks]);
  const cat = categoryOf(categories, note.cat);
  const linkedTasks = tasks.filter((t) => t.links.includes(note.id));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-card-line px-4 py-3">
        <Button size="sm" onClick={onBack} className="gap-1.5 pr-3.5 pl-2.5">
          <Icon d={NOTE_ICONS.back} size={16} />
          {cat.name}
        </Button>
        <span className="text-[13px] text-muted">
          Ghi chú / {cat.name} / {note.title || NOTE_MESSAGES.untitled}
        </span>
        <div className="flex-auto" />
        <Button
          size="sm"
          onClick={() => {
            if (archiveWithUndo("note", note.id)) onBack();
          }}
          className="gap-1.5"
        >
          <Icon d={NOTE_ICONS.archive} size={15} />
          {ARCHIVE_COPY.action}
        </Button>
        <Button
          variant="segment"
          size="sm"
          aria-pressed={note.pinned}
          onClick={() => updateNote(note.id, { pinned: !note.pinned })}
          className="gap-1.5"
        >
          <Icon d={NOTE_ICONS.pin} size={15} />
          Ghim
        </Button>
      </div>

      <article className="mx-auto max-w-[760px] px-7 pt-[26px] pb-10">
        <label htmlFor="nx-ed-title" className="sr-only">
          Tiêu đề ghi chú
        </label>
        <input
          id="nx-ed-title"
          value={note.title}
          onChange={(e) => updateNote(note.id, { title: e.target.value })}
          className="w-full border-0 border-b-2 border-transparent bg-transparent p-0 text-[32px] font-extrabold tracking-[-0.02em] text-ink focus-visible:border-focus focus-visible:outline-none"
        />
        <div className="mt-2.5 mb-1.5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span style={catStyle(cat.color)} className="cat-pill rounded-lg px-2.5 py-0.5 text-[12.5px] font-bold whitespace-nowrap text-ink">
            {cat.name}
          </span>
          <span>Sửa lần cuối {note.edited}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-card-line pt-2.5 pb-[18px]">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-muted">
            <Icon d={PLAN_ICONS.link} size={15} />
            Việc liên kết
          </span>
          {linkedTasks.map((t) => (
            <Link
              key={t.id}
              href={hrefWithParam("/plan", "task", t.id)}
              className={cn(buttonVariants({ variant: "secondary" }), "min-h-8 px-3.5 text-[13px] no-underline")}
            >
              {t.title || "Chưa đặt tên"}
            </Link>
          ))}
          {linkedTasks.length === 0 && <span className="text-[13px] text-muted">{NOTE_MESSAGES.noLinkedTasks}</span>}
        </div>

        <div className="flex flex-col gap-3 pt-[18px] text-[15.5px] leading-[1.65]">
          {note.blocks.map((b, i) => (
            <Block key={i} block={b} onToggle={(ii) => toggleCheck(note.id, i, ii)} />
          ))}
          <label htmlFor="nx-ed-draft" className="sr-only">
            Viết tiếp
          </label>
          <textarea
            id="nx-ed-draft"
            rows={4}
            value={note.draft}
            onChange={(e) => updateNote(note.id, { draft: e.target.value })}
            placeholder="Viết tiếp… Gõ / để chèn tiêu đề, checklist, đoạn code hoặc liên kết"
            className="w-full resize-y border-0 border-t border-dashed border-card-line bg-transparent py-2.5 text-[15.5px] leading-[1.65] text-ink"
          />
        </div>
      </article>
    </>
  );
}

function Block({ block, onToggle }: { block: NoteBlock; onToggle: (itemIndex: number) => void }) {
  switch (block.k) {
    case "h":
      return <h3 className="m-0 mt-2.5 text-[21px] font-extrabold">{block.text}</h3>;
    case "p":
      return block.text ? <p className="m-0">{block.text}</p> : null;
    case "quote":
      return <blockquote className="m-0 border-l-[3px] border-accent py-1 pl-4 text-muted">{block.text}</blockquote>;
    case "code":
      return (
        <pre className="m-0 overflow-x-auto rounded-xl bg-code-bg px-4 py-3.5 font-mono text-[13.5px] leading-[1.55]">
          <code>{block.text}</code>
        </pre>
      );
    case "check":
      return (
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {block.items.map((it, ii) => (
            <li key={ii}>
              <CheckItem checked={it.done} onToggle={() => onToggle(ii)} className="text-[15.5px]">
                {it.t}
              </CheckItem>
            </li>
          ))}
        </ul>
      );
  }
}

"use client";

import { useMemo } from "react";
import { createPortal } from "react-dom";
import { live } from "@/lib/archive";
import { Icon } from "@/components/icon";
import { catStyle } from "@/components/notes/category-nav";
import { GmailSection } from "@/components/notes/gmail-section";
import { Button } from "@/components/ui/button";
import { GMAIL_COPY } from "@/config/gmail";
import { ALL_NOTES, INBOX_ID, NOTE_ICONS, NOTE_MESSAGES } from "@/config/notes";
import { PLAN_ICONS } from "@/config/plan";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { categoryOf, filterNotes, notePreview } from "@/lib/notes";
import { useNotes } from "@/stores/notes-store";
import type { Note } from "@/types/nexus";

const sectionLabel = "text-[13px] font-bold tracking-[.06em] text-muted";

/** Word-like document list: pinned cards + all rows. */
export function NoteList({ onOpen }: { onOpen: (id: string) => void }) {
  const hydrated = usePersistedHydrated();
  const allNotes = useNotes((s) => s.notes);
  const notes = useMemo(() => live(allNotes), [allNotes]);
  const categories = useNotes((s) => s.categories);
  const selected = useNotes((s) => s.selectedCat);
  const query = useNotes((s) => s.query);
  const setQuery = useNotes((s) => s.setQuery);
  const openNewNote = useNotes((s) => s.openNewNote);

  const inCat = filterNotes(notes, selected, query);
  const pinned = inCat.filter((n) => n.pinned);
  const title = selected === ALL_NOTES.id ? ALL_NOTES.name : categoryOf(categories, selected).name;
  const cat = (n: Note) => categoryOf(categories, n.cat);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5 border-b border-card-line px-[22px] pt-[18px] pb-3">
        <h2 className="m-0 text-xl font-extrabold">{hydrated ? title : ""}</h2>
        <span className="text-sm text-muted">{hydrated ? `${inCat.length} ghi chú` : ""}</span>
        <div className="flex-auto" />
        <div className="relative flex items-center compact:order-last compact:w-full">
          <Icon d={PLAN_ICONS.search} size={16} className="pointer-events-none absolute left-2.5 text-muted" />
          <input
            type="search"
            placeholder="Tìm ghi chú"
            aria-label="Tìm ghi chú"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-10 w-[200px] rounded-xl border border-card-line bg-card pr-3 pl-[34px] text-sm text-ink compact:w-full"
          />
        </div>
        <Button variant="primary" size="sm" className="px-4 compact:hidden" onClick={openNewNote}>
          + Ghi chú mới
        </Button>
      </div>
      {/* On a phone the same action is a round button over the list, above the bottom bar (where the thumb is). It goes to <body>: the glass panel
          has a backdrop filter, which would make "fixed" mean "fixed to the panel". */}
      {hydrated &&
        createPortal(
          <button
            type="button"
            onClick={openNewNote}
            aria-label={NOTE_MESSAGES.newNote}
            title={NOTE_MESSAGES.newNote}
            className="fixed right-4 bottom-[calc(var(--bottom-nav-h,0px)_+_16px)] z-20 hidden size-14 cursor-pointer place-items-center rounded-full border-0 bg-accent p-0 text-accent-ink shadow-[0_8px_22px_rgba(0,0,0,.28)] hover:brightness-110 compact:grid"
          >
            <Icon d={PLAN_ICONS.plus} size={26} strokeWidth={2.4} />
          </button>,
          document.body,
        )}

      {selected === INBOX_ID && <GmailSection />}

      {hydrated && pinned.length > 0 && (
        <>
          <h3 className={`mx-[22px] mt-4 mb-2 ${sectionLabel}`}>ĐÃ GHIM</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 px-[22px]">
            {pinned.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onOpen(n.id)}
                style={catStyle(cat(n).color)}
                className="flex min-h-[120px] flex-col gap-2 rounded-card border border-card-line bg-card px-4 py-3.5 text-left text-ink hover:bg-hover"
              >
                <span className="flex items-center gap-2 text-[15px] font-extrabold">
                  <Icon d={NOTE_ICONS.pin} size={14} className="shrink-0" />
                  <span className="truncate">{n.title || NOTE_MESSAGES.untitled}</span>
                </span>
                <span className="line-clamp-2 text-[13px] leading-[1.45] text-muted">{notePreview(n)}</span>
                <span className="mt-auto flex items-center gap-2 text-xs text-muted">
                  <span aria-hidden="true" className="cat-swatch size-2 rounded-[2px]" />
                  {cat(n).name} · {n.edited}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {hydrated && (
        <>
          <h3 className={`mx-[22px] mt-[18px] mb-1 ${sectionLabel}`}>TẤT CẢ</h3>
          <ul className="m-0 list-none px-3 pb-4">
            {inCat.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onOpen(n.id)}
                  style={catStyle(cat(n).color)}
                  className="flex min-h-14 w-full items-center gap-3.5 rounded-[10px] border-0 border-b border-card-line bg-transparent px-2.5 py-2 text-left text-ink hover:bg-hover"
                >
                  <Icon d={NOTE_ICONS.doc} size={22} className="cat-ink shrink-0" />
                  <span className="flex min-w-0 flex-auto flex-col gap-0.5">
                    <span className="truncate text-[14.5px] font-bold">{n.title || NOTE_MESSAGES.untitled}</span>
                    <span className="truncate text-[13px] text-muted">{notePreview(n)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-muted">
                    {n.src === "gmail" && (
                      <span className="rounded-md border border-card-line bg-card px-1.5 py-px text-[11px] font-bold text-ink">{GMAIL_COPY.label}</span>
                    )}
                    <span aria-hidden="true" className="cat-swatch size-2 rounded-[2px]" />
                    {cat(n).name}
                  </span>
                  <span className="shrink-0 basis-24 text-right text-[12.5px] text-muted tabular-nums">{n.edited}</span>
                </button>
              </li>
            ))}
          </ul>
          {inCat.length === 0 && <p className="m-0 px-[22px] pt-2 pb-6 text-sm text-muted">{NOTE_MESSAGES.emptyCategory}</p>}
        </>
      )}
    </>
  );
}

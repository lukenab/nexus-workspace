"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { live } from "@/lib/archive";
import { Icon } from "@/components/icon";
import { catStyle } from "@/components/notes/category-nav";
import { GmailSection } from "@/components/notes/gmail-section";
import { NoteMenuItems } from "@/components/notes/note-menu-items";
import { ShareDialog } from "@/components/share/share-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { GMAIL_COPY } from "@/config/gmail";
import { ALL_NOTES, INBOX_ID, NOTE_ICONS, NOTE_MESSAGES, TOOLBAR_COPY } from "@/config/notes";
import { PLAN_ICONS } from "@/config/plan";
import { MAX_NOTES_AT_ONCE, NOTE_SEND_COPY } from "@/config/shares";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useIsOwner } from "@/hooks/use-shares";
import { categoryOf, filterNotes, notePreview } from "@/lib/notes";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import type { Note } from "@/types/nexus";

const sectionLabel = "text-[13px] font-bold tracking-[.06em] text-muted";
const MENU_BUTTON = "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-[rgba(127,127,127,.16)] hover:text-ink compact:size-11";

/** The tick box of a note while notes are being picked to send. */
function Tick({ on }: { on: boolean }) {
  return (
    <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] text-white", on ? "border-accent bg-accent" : "border-card-line")}>
      {on && <Icon d="M5 12.5l4.5 4.5L19 7.5" size={14} strokeWidth={2.6} />}
    </span>
  );
}

/** The "⋯" of a note in the list: pin it, move it to another category, send it (the owner only: `onSend`), put it away or delete it. */
function RowMenu({ note, onSend, className }: { note: Note; onSend?: () => void; className?: string }) {
  const updateNote = useNotes((s) => s.updateNote);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={NOTE_SEND_COPY.rowActions(note.title)} className={cn(MENU_BUTTON, className)}>
        <Icon d={NOTE_ICONS.more} size={20} strokeWidth={3} />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={NOTE_SEND_COPY.rowActions(note.title)} align="end">
        <NoteMenuItems
          note={note}
          onSend={onSend}
          before={<DropdownMenuItem onClick={() => updateNote(note.id, { pinned: !note.pinned })}>{note.pinned ? TOOLBAR_COPY.unpinNote : TOOLBAR_COPY.pinNote}</DropdownMenuItem>}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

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
  const owner = useIsOwner();
  /** Picking notes to send (the owner only): the ids in the order they were ticked. */
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  /** The notes the window "Gửi cho người dùng" is open for, or null. */
  const [sending, setSending] = useState<Note[] | null>(null);

  const inCat = filterNotes(notes, selected, query);
  // only what is in the list now counts (a note hidden by another category or a search is no longer chosen)
  const chosen = inCat.filter((n) => picked.includes(n.id));
  const full = chosen.length >= MAX_NOTES_AT_ONCE;
  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_NOTES_AT_ONCE ? cur : [...cur, id]));
  const stopPicking = () => {
    setPicking(false);
    setPicked([]);
  };
  const pick = (n: Note) => ({ role: "checkbox" as const, "aria-checked": picked.includes(n.id), "aria-label": NOTE_SEND_COPY.pick(n.title), disabled: !picked.includes(n.id) && full, onClick: () => toggle(n.id) });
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
        {owner && inCat.length > 0 && (
          <Button size="sm" className="px-4" aria-pressed={picking} onClick={() => (picking ? stopPicking() : setPicking(true))}>
            {picking ? NOTE_SEND_COPY.cancel : NOTE_SEND_COPY.choose}
          </Button>
        )}
        <Button variant="primary" size="sm" className="px-4 compact:hidden" onClick={openNewNote}>
          + Ghi chú mới
        </Button>
      </div>
      {/* On a phone the same action is a round button over the list, above the bottom bar (where the thumb is). It goes to <body>: the glass panel
          has a backdrop filter, which would make "fixed" mean "fixed to the panel". */}
      {hydrated &&
        !picking &&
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
      {picking && <p className="m-0 px-[22px] pt-3 text-[13px] text-muted">{NOTE_SEND_COPY.hint(MAX_NOTES_AT_ONCE)}</p>}

      {hydrated && pinned.length > 0 && (
        <>
          <h3 className={`mx-[22px] mt-4 mb-2 ${sectionLabel}`}>ĐÃ GHIM</h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3 px-[22px]">
            {pinned.map((n) => (
              <div key={n.id} className="relative flex">
                <button
                  type="button"
                  {...(picking ? pick(n) : { onClick: () => onOpen(n.id) })}
                  style={catStyle(cat(n).color)}
                  className={cn("flex min-h-[120px] w-full flex-col gap-2 rounded-card border border-card-line bg-card px-4 py-3.5 text-left text-ink hover:bg-hover disabled:cursor-default disabled:opacity-45 disabled:hover:bg-card", "pr-12", picking && picked.includes(n.id) && "border-accent/40 bg-accent/10")}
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
                {picking ? (
                  <span className="pointer-events-none absolute top-3 right-3.5">
                    <Tick on={picked.includes(n.id)} />
                  </span>
                ) : (
                  <RowMenu note={n} onSend={owner ? () => setSending([n]) : undefined} className="absolute top-2 right-2" />
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {hydrated && (
        <>
          <h3 className={`mx-[22px] mt-[18px] mb-1 ${sectionLabel}`}>TẤT CẢ</h3>
          <ul className="m-0 list-none px-3 pb-4">
            {inCat.map((n) => (
              <li key={n.id} className="relative">
                <button
                  type="button"
                  {...(picking ? pick(n) : { onClick: () => onOpen(n.id) })}
                  style={catStyle(cat(n).color)}
                  className={cn("flex min-h-14 w-full items-center gap-3.5 rounded-[10px] border-0 border-b border-card-line bg-transparent px-2.5 py-2 text-left text-ink hover:bg-hover disabled:cursor-default disabled:opacity-45 disabled:hover:bg-transparent", "pr-12", picking && picked.includes(n.id) && "bg-accent/10")}
                >
                  {picking && <Tick on={picked.includes(n.id)} />}
                  <Icon d={NOTE_ICONS.doc} size={22} className="cat-ink shrink-0" />
                  <span className="flex min-w-0 flex-auto flex-col gap-0.5">
                    <span className="truncate text-[14.5px] font-bold">{n.title || NOTE_MESSAGES.untitled}</span>
                    <span className="truncate text-[13px] text-muted">{notePreview(n)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-muted compact:hidden">
                    {n.src === "gmail" && (
                      <span className="rounded-md border border-card-line bg-card px-1.5 py-px text-[11px] font-bold text-ink">{GMAIL_COPY.label}</span>
                    )}
                    <span aria-hidden="true" className="cat-swatch size-2 rounded-[2px]" />
                    {cat(n).name}
                  </span>
                  <span className="shrink-0 basis-24 text-right text-[12.5px] text-muted tabular-nums compact:basis-auto">{n.edited}</span>
                </button>
                {!picking && <RowMenu note={n} onSend={owner ? () => setSending([n]) : undefined} className="absolute top-1/2 right-1 -translate-y-1/2" />}
              </li>
            ))}
          </ul>
          {inCat.length === 0 && <p className="m-0 px-[22px] pt-2 pb-6 text-sm text-muted">{NOTE_MESSAGES.emptyCategory}</p>}
        </>
      )}

      {picking && (
        <div className="sticky bottom-[calc(var(--bottom-nav-h,0px)_+_12px)] z-10 mx-3 mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-card-line bg-menu px-4 py-3 shadow-[0_2px_8px_rgba(0,0,0,.08)]">
          <span aria-live="polite" className="mr-auto text-sm font-bold">
            {chosen.length === 0 ? NOTE_SEND_COPY.none : full ? `${NOTE_SEND_COPY.picked(chosen.length)} · ${NOTE_SEND_COPY.max(MAX_NOTES_AT_ONCE)}` : NOTE_SEND_COPY.picked(chosen.length)}
          </span>
          <Button size="sm" onClick={stopPicking}>
            {NOTE_SEND_COPY.cancel}
          </Button>
          <Button variant="primary" size="sm" className="px-4" disabled={chosen.length === 0} onClick={() => setSending(chosen)}>
            {NOTE_SEND_COPY.send}
          </Button>
        </div>
      )}
      {owner && sending && sending.length > 0 && (
        <ShareDialog open onClose={() => setSending(null)} onSent={stopPicking} kind="note" sourceId={sending[0].id} title={sending[0].title} many={sending.map((n) => ({ sourceId: n.id, title: n.title }))} />
      )}
    </>
  );
}

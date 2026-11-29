"use client";

import { live } from "@/lib/archive";
import { useState, type CSSProperties, useMemo } from "react";
import { Icon } from "@/components/icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ALL_NOTES, CATEGORY_COPY, INBOX_ID, NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";

/** Category color is user data, passed to CSS as --cat. */
export const catStyle = (color: string) => ({ "--cat": color }) as CSSProperties;

const ROW = "flex min-h-10 min-w-0 flex-auto items-center gap-2.5 rounded-xl border-0 bg-transparent px-2.5 text-left text-sm font-semibold text-ink hover:bg-hover aria-[current=true]:bg-selected aria-[current=true]:text-selected-ink compact:min-h-9 compact:rounded-full compact:px-3.5 compact:whitespace-nowrap";
const TOOL = "grid size-8 shrink-0 place-items-center rounded-lg border-0 bg-transparent p-0 text-selected-ink hover:bg-[color-mix(in_srgb,currentColor_16%,transparent)] aria-expanded:bg-[color-mix(in_srgb,currentColor_16%,transparent)]";

/**
 * "MỤC" column: all notes + categories with counts, "+ Mục mới", and for the chosen category: rename and delete (Hộp thư is neither).
 * On a phone it is one row of chips that scrolls sideways, right under the title, so the notes are on the first screen.
 */
export function CategoryNav({ onSelect }: { onSelect: () => void }) {
  const hydrated = usePersistedHydrated();
  const categories = useNotes((s) => s.categories);
  const allNotes = useNotes((s) => s.notes);
  const notes = useMemo(() => live(allNotes), [allNotes]);
  const selected = useNotes((s) => s.selectedCat);
  const selectCategory = useNotes((s) => s.selectCategory);
  const addCategory = useNotes((s) => s.addCategory);
  const renameCategory = useNotes((s) => s.renameCategory);
  const removeCategory = useNotes((s) => s.removeCategory);
  const restoreCategory = useNotes((s) => s.restoreCategory);
  const notify = useUi((s) => s.notify);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");

  const startRename = (id: string, current: string) => {
    setEditing(id);
    setName(current);
    setProblem("");
  };
  const saveRename = (id: string) => {
    const error = renameCategory(id, name);
    if (error) return setProblem(error);
    setEditing(null);
  };
  const remove = (id: string, label: string) => {
    const removed = removeCategory(id);
    if (!removed) return;
    notify(CATEGORY_COPY.removed(label, removed.noteIds.length), 8000, {
      label: CATEGORY_COPY.undo,
      run: () => {
        restoreCategory(removed);
        notify(CATEGORY_COPY.restored(label));
      },
    });
  };

  const items = [ALL_NOTES, ...categories].map((c) => ({
    ...c,
    count: c.id === ALL_NOTES.id ? notes.length : notes.filter((n) => n.cat === c.id).length,
  }));

  return (
    <nav
      aria-label="Mục ghi chú"
      className="glass-dense nx-scroll flex min-w-[200px] flex-[0_1_240px] flex-col gap-1 overflow-y-auto px-3 py-4 compact:min-w-0 compact:flex-[0_0_100%] compact:flex-row compact:items-center compact:gap-1.5 compact:overflow-x-auto compact:overflow-y-hidden compact:px-3 compact:py-2.5"
    >
      <h2 className="m-0 mb-1.5 px-2 text-[13px] font-bold tracking-[.06em] text-muted compact:hidden">MỤC</h2>
      {hydrated &&
        items.map((c) => {
          const editable = c.id !== ALL_NOTES.id && c.id !== INBOX_ID;
          if (editing === c.id) {
            return (
              <div key={c.id} className="flex flex-col gap-1 compact:w-[210px] compact:shrink-0">
                <input
                  autoFocus
                  value={name}
                  maxLength={60}
                  aria-label={CATEGORY_COPY.renameField}
                  aria-invalid={problem !== ""}
                  onChange={(e) => (setName(e.target.value), setProblem(""))}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing) return;
                    if (e.key === "Enter") saveRename(c.id);
                    if (e.key === "Escape") setEditing(null);
                  }}
                  onBlur={() => !problem && setEditing(null)}
                  className="min-h-10 rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
                />
                {problem && (
                  <p role="alert" className="m-0 px-1 text-xs text-danger">
                    {problem}
                  </p>
                )}
              </div>
            );
          }
          return (
            <div key={c.id} style={catStyle(c.color)} data-active={selected === c.id} className="flex items-center gap-0.5 rounded-xl data-[active=true]:bg-selected compact:shrink-0 compact:rounded-full compact:border compact:border-card-line compact:data-[active=true]:border-transparent">
              <button
                type="button"
                aria-current={selected === c.id ? "true" : undefined}
                onClick={() => {
                  selectCategory(c.id);
                  onSelect();
                }}
                className={cn(ROW, "aria-[current=true]:bg-transparent")}
              >
                <span aria-hidden="true" className="cat-swatch size-2.5 shrink-0 rounded-[3px]" />
                <span className="min-w-0 flex-auto truncate">{c.name}</span>
                <span className="text-xs tabular-nums opacity-70">{c.count}</span>
              </button>
              {editable && selected === c.id && (
                <DropdownMenu>
                  <DropdownMenuTrigger aria-label={TOOLBAR_COPY.categoryMenu(c.name)} title={TOOLBAR_COPY.moreActions} className={cn(TOOL, "mr-1")}>
                    <Icon d={NOTE_ICONS.more} size={17} strokeWidth={3} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent aria-label={TOOLBAR_COPY.categoryMenu(c.name)} align="end" className="min-w-[180px]">
                    <DropdownMenuItem onClick={() => startRename(c.id, c.name)}>{CATEGORY_COPY.renameItem}</DropdownMenuItem>
                    <DropdownMenuItem variant="danger" onClick={() => remove(c.id, c.name)}>
                      {CATEGORY_COPY.removeItem}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          );
        })}
      <input
        placeholder="+ Mục mới, nhấn Enter"
        aria-label="Tên mục mới"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          const name = draft.trim();
          if (!name) return;
          addCategory(name);
          setDraft("");
          onSelect();
        }}
        className="mt-2 min-h-10 rounded-xl border border-card-line bg-card px-3 text-sm text-ink compact:mt-0 compact:min-h-9 compact:w-[180px] compact:shrink-0 compact:rounded-full"
      />
    </nav>
  );
}

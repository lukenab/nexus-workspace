"use client";

import { live } from "@/lib/archive";
import { useState, type CSSProperties, useMemo } from "react";
import { ALL_NOTES } from "@/config/notes";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useNotes } from "@/stores/notes-store";

/** Category color is user data, passed to CSS as --cat. */
export const catStyle = (color: string) => ({ "--cat": color }) as CSSProperties;

/** "MỤC" column: all notes + categories with counts, and "+ Mục mới". */
export function CategoryNav({ onSelect }: { onSelect: () => void }) {
  const hydrated = usePersistedHydrated();
  const categories = useNotes((s) => s.categories);
  const allNotes = useNotes((s) => s.notes);
  const notes = useMemo(() => live(allNotes), [allNotes]);
  const selected = useNotes((s) => s.selectedCat);
  const selectCategory = useNotes((s) => s.selectCategory);
  const addCategory = useNotes((s) => s.addCategory);
  const [draft, setDraft] = useState("");

  const items = [ALL_NOTES, ...categories].map((c) => ({
    ...c,
    count: c.id === ALL_NOTES.id ? notes.length : notes.filter((n) => n.cat === c.id).length,
  }));

  return (
    <nav
      aria-label="Mục ghi chú"
      className="glass-dense nx-scroll flex min-w-[200px] flex-[0_1_240px] flex-col gap-1 overflow-y-auto px-3 py-4"
    >
      <h2 className="m-0 mb-1.5 px-2 text-[13px] font-bold tracking-[.06em] text-muted">MỤC</h2>
      {hydrated &&
        items.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-current={selected === c.id ? "true" : undefined}
            onClick={() => {
              selectCategory(c.id);
              onSelect();
            }}
            style={catStyle(c.color)}
            className="flex min-h-10 w-full items-center gap-2.5 rounded-xl border-0 bg-transparent px-2.5 text-left text-sm font-semibold text-ink hover:bg-hover aria-[current=true]:bg-selected aria-[current=true]:text-selected-ink"
          >
            <span aria-hidden="true" className="cat-swatch size-2.5 shrink-0 rounded-[3px]" />
            <span className="min-w-0 flex-auto truncate">{c.name}</span>
            <span className="text-xs tabular-nums opacity-70">{c.count}</span>
          </button>
        ))}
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
        className="mt-2 min-h-10 rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
      />
    </nav>
  );
}

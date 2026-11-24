"use client";

import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { PLAN_MESSAGES } from "@/config/plan";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { Quote } from "@/types/nexus";

const fieldClass = "rounded-xl border border-card-line bg-card px-3 text-sm text-ink";

/** Persisted quote under the table title. Click to edit; Enter saves, Shift+Enter breaks line, Esc cancels. */
export function QuoteEditor() {
  const hydrated = usePersistedHydrated();
  const quote = usePlan((s) => s.quote);
  const setQuote = usePlan((s) => s.setQuote);
  const notify = useUi((s) => s.notify);
  const [draft, setDraft] = useState<Quote | null>(null);

  const save = () => {
    if (!draft) return;
    if (!draft.text.trim()) {
      notify(PLAN_MESSAGES.quoteEmpty);
      return;
    }
    setQuote({ text: draft.text.trim(), by: draft.by.trim() });
    setDraft(null);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      setDraft(null);
    } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      save();
    }
  };

  if (!hydrated) return <div className="mt-1.5 min-h-[33px]" />;

  if (!draft) {
    return (
      <button
        type="button"
        onClick={() => setDraft(quote)}
        title="Bấm để sửa câu trích dẫn"
        className="mt-1.5 -ml-2 block max-w-[780px] rounded-[10px] border-0 bg-transparent px-2 py-1.5 text-left text-sm leading-normal text-muted italic hover:bg-hover"
      >
        “{quote.text}” {quote.by && <span className="font-semibold not-italic">{quote.by}</span>}
      </button>
    );
  }

  return (
    <div className="mt-2 flex max-w-[780px] flex-col gap-2">
      <label htmlFor="nx-qt-text" className="sr-only">
        Câu trích dẫn
      </label>
      <textarea
        id="nx-qt-text"
        rows={2}
        autoFocus
        value={draft.text}
        onChange={(e) => setDraft({ ...draft, text: e.target.value })}
        onKeyDown={onKeyDown}
        className={`${fieldClass} min-h-10 resize-y py-2 leading-normal italic`}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="nx-qt-author" className="text-[13px] text-muted">
          Tác giả
        </label>
        <input
          id="nx-qt-author"
          value={draft.by}
          onChange={(e) => setDraft({ ...draft, by: e.target.value })}
          onKeyDown={onKeyDown}
          className={`${fieldClass} min-h-10 w-[220px]`}
        />
        <div className="flex-auto" />
        <Button size="sm" onClick={() => setDraft(null)} className="px-3.5">
          Hủy
        </Button>
        <Button size="sm" variant="primary" onClick={save} className="px-4">
          Lưu
        </Button>
      </div>
    </div>
  );
}

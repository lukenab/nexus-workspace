"use client";

import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { PLAN_MESSAGES } from "@/config/plan";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";

/** Persisted quote under the table title. Click to edit; Enter saves, Shift+Enter breaks line, Esc cancels. */
export function QuoteEditor() {
  const hydrated = usePersistedHydrated();
  const quote = usePlan((s) => s.quote);
  const setQuote = usePlan((s) => s.setQuote);
  const notify = useUi((s) => s.notify);
  const [draft, setDraft] = useState<string | null>(null);

  const save = () => {
    if (draft === null) return;
    if (!draft.trim()) {
      notify(PLAN_MESSAGES.quoteEmpty);
      return;
    }
    setQuote({ text: draft.trim() });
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

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft(quote.text)}
        title="Bấm để sửa câu trích dẫn"
        className="mt-1.5 -ml-2 block max-w-[780px] rounded-[10px] border-0 bg-transparent px-2 py-1.5 text-left text-sm leading-normal text-muted italic hover:bg-hover"
      >
        {quote.text}
      </button>
    );
  }

  return (
    <div className="mt-2 flex max-w-[780px] flex-col gap-2">
      <label htmlFor="nx-qt-text" className="sr-only">
        Câu trích dẫn, kèm tác giả nếu có
      </label>
      <textarea
        id="nx-qt-text"
        rows={2}
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={onKeyDown}
        className="min-h-10 resize-y rounded-xl border border-card-line bg-card px-3 py-2 text-sm leading-normal text-ink italic"
      />
      <div className="flex justify-end gap-2">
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

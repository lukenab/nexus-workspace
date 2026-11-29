"use client";

import { useEffect, useState, type RefObject } from "react";
import { readDom, setOffsets } from "@/lib/rich-dom";

/**
 * Moves the focus to the n-th text box (a text area, or a text with marks) inside an element once the next render is done (a box that was just added, or the one before
 * the one that was just removed). `focusField(index, true)` puts the caret at the end of the text, `false` at its start.
 */
export function useFocusField(box: RefObject<HTMLElement | null>) {
  const [request, setRequest] = useState<{ index: number; end: boolean; pos?: number; n: number } | null>(null);

  useEffect(() => {
    if (!request) return;
    const field = box.current?.querySelectorAll<HTMLElement>("textarea, [data-rich]")[request.index];
    if (!field) return;
    field.focus();
    if (field instanceof HTMLTextAreaElement) {
      const at = request.pos ?? (request.end ? field.value.length : 0);
      field.setSelectionRange(at, at);
    } else setOffsets(field, request.pos ?? (request.end ? readDom(field).text.length : 0));
  }, [box, request]);

  return (index: number, end = false, pos?: number) => setRequest((r) => ({ index, end, pos, n: (r?.n ?? 0) + 1 }));
}

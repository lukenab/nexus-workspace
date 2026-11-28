"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Moves the focus to the n-th text box inside an element once the next render is done (a box that was just added, or the one before
 * the one that was just removed). `focusField(index, true)` puts the caret at the end of the text, `false` at its start.
 */
export function useFocusField(box: RefObject<HTMLElement | null>) {
  const [request, setRequest] = useState<{ index: number; end: boolean; n: number } | null>(null);

  useEffect(() => {
    if (!request) return;
    const field = box.current?.querySelectorAll<HTMLTextAreaElement>("textarea")[request.index];
    if (!field) return;
    field.focus();
    const at = request.end ? field.value.length : 0;
    field.setSelectionRange(at, at);
  }, [box, request]);

  return (index: number, end = false) => setRequest((r) => ({ index, end, n: (r?.n ?? 0) + 1 }));
}

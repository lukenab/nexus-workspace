"use client";

import { useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * A text box with no frame that grows with what is typed (no scrollbar, no resize handle). The focus is shown by the block around it
 * (see block-editor.tsx), not by the browser's outline.
 */
export function AutoText({ value, className, autoFocus, ...rest }: ComponentProps<"textarea"> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return <textarea ref={ref} rows={1} value={value} spellCheck={false} {...rest} className={cn("block w-full resize-none overflow-hidden border-0 bg-transparent p-0 text-ink outline-none focus-visible:outline-none", className)} />;
}

"use client";

import { useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { LEARN_COPY } from "@/config/learn";
import { cn } from "@/lib/utils";

/** What the window of a round of study looks like and how it is made bigger: the same for flashcards, multiple choice and the daily review. */
const KEY = "nexus-learn-expanded";
const EXPAND = "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7";
const SHRINK = "M20 10h-6V4M4 14h6v6M14 10l7-7M3 21l7-7";

/** Whether the window fills the whole screen. The choice is kept on this device (nothing else is, and a blocked store only means it is not remembered). */
export function useExpanded(): [boolean, () => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setOn((cur) => {
      try {
        localStorage.setItem(KEY, cur ? "0" : "1");
      } catch {
        /* not remembered */
      }
      return !cur;
    });
  return [on, toggle];
}

/**
 * A key held down repeats, and a window of study must take one press for one step: holding → or Enter would go through the whole round (or, on a question not
 * answered yet, shuffle it all to the end). Call it first in a key handler: true means the key was a repeat of a key that moves or goes on, which is now ignored
 * (and, for Enter, kept from pressing the focused button again and again).
 */
export function ignoreRepeat(e: Pick<KeyboardEvent, "repeat" | "key" | "preventDefault">): boolean {
  if (!e.repeat || (e.key !== "Enter" && e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return false;
  e.preventDefault();
  return true;
}

/** The window: a card in the middle, or (expanded) the whole screen with nothing around it, so only the question is there. */
export const sessionWindow = (expanded: boolean) =>
  expanded
    ? "h-dvh max-h-dvh w-screen max-w-none gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none"
    : "h-[min(820px,calc(100dvh-24px))] w-[min(960px,calc(100%-32px))] gap-0 overflow-hidden p-0 compact:h-[calc(100dvh-24px)] compact:w-[calc(100%-24px)]";

/** The side padding of the header, the body and the footer: the same 22px, or (expanded) the text kept to a readable column in the middle of a wide screen. */
export const sessionPad = (expanded: boolean) => (expanded ? "px-[max(22px,calc((100%-1000px)/2))]" : "px-[22px]");

/** The round button beside "Đóng": makes the window fill the screen, or gives it back. Not on a small screen, where the window already does. A mouse click leaves the focus where it was (the card, the options), so Space and Enter go on doing what they did instead of pressing this button again. */
export function ExpandButton({ expanded, onToggle }: { expanded: boolean; onToggle: () => void }) {
  const label = expanded ? LEARN_COPY.shrink : LEARN_COPY.expand;
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={expanded} onMouseDown={(e) => e.preventDefault()} onClick={onToggle} className={cn("grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-card p-0 text-ink hover:bg-track compact:hidden")}>
      <Icon d={expanded ? SHRINK : EXPAND} size={18} />
    </button>
  );
}

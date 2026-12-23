"use client";

import { Icon } from "@/components/icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FLASH_COPY } from "@/config/learn";

const RESTART_ICON = "M3 12a9 9 0 1 0 2.64-6.36L3 8M3 3v5h5";

type Props = {
  /** How many different cards the round has, and how many of them are "Quên" or "Khó" so far. */
  total: number;
  unsure: number;
  onAgain: () => void;
  onUnsure: () => void;
  /** "Đặt lại tiến độ cả bộ…": only for a round on one deck. */
  onReset?: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** The round button in the header of a round of flashcards: start it again, with all of it or only what is not yet known, or wipe the progress of the deck. */
export function RestartMenu({ total, unsure, onAgain, onUnsure, onReset, open, onOpenChange }: Props) {
  const item = "flex-col items-start justify-center gap-0.5 py-2";
  const hint = "text-xs font-medium text-muted";
  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={FLASH_COPY.restartMenu}
        title={FLASH_COPY.restartMenu}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-card p-0 text-ink hover:bg-track"
      >
        <Icon d={RESTART_ICON} size={18} />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={FLASH_COPY.restartMenu} align="end" className="w-[min(320px,calc(100vw-32px))]">
        <DropdownMenuItem className={item} onClick={onAgain}>
          <span>{FLASH_COPY.again}</span>
          <span className={hint}>{FLASH_COPY.againHint(total)}</span>
        </DropdownMenuItem>
        <DropdownMenuItem className={`${item} data-disabled:cursor-default data-disabled:opacity-50`} disabled={unsure === 0} onClick={onUnsure}>
          <span>{FLASH_COPY.unsure}</span>
          <span className={hint}>{FLASH_COPY.unsureHint(unsure)}</span>
        </DropdownMenuItem>
        {onReset && (
          <DropdownMenuItem variant="danger" className={item} onClick={onReset}>
            <span>{FLASH_COPY.reset}</span>
            <span className={hint}>{FLASH_COPY.resetHint}</span>
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

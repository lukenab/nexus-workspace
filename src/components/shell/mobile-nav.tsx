"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { FeedbackBox } from "@/components/shell/feedback-box";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { NAV } from "@/config/navigation";
import { NOTE_ICONS } from "@/config/notes";
import { useCurrentPage } from "@/hooks/use-current-page";
import { useIsOwner } from "@/hooks/use-is-owner";
import { cn } from "@/lib/utils";
import type { PageId } from "@/types/nexus";

/** The pages that are always in the bar; the rest are behind "Thêm". */
const MAIN: PageId[] = ["today", "plan", "note", "habit"];
const MORE_LABEL = "Thêm";

const ITEM = "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border-0 bg-transparent px-1 text-[11px] font-bold text-muted no-underline hover:bg-hover aria-[current=page]:text-ink aria-[current=page]:bg-selected aria-[current=page]:text-selected-ink";

/**
 * The navigation on a phone: a bar at the bottom of the screen (where the thumb is) with the four pages used most and "Thêm", which opens
 * a sheet with the other pages and the feedback box. The sidebar, which on a phone was a long block above the page, is not shown there
 * (components/shell/sidebar.tsx). The bar's height is the variable --bottom-nav-h (globals.css), which the things that stick to the bottom
 * of the screen (the notes toolbar, the selection bar, the notices) keep above.
 */
export function MobileNav() {
  const page = useCurrentPage();
  const isOwner = useIsOwner();
  const [open, setOpen] = useState(false);
  const main = NAV.filter((n) => MAIN.includes(n.id));
  const more = NAV.filter((n) => !MAIN.includes(n.id) && (!n.ownerOnly || isOwner));
  const moreActive = more.some((n) => n.id === page);

  return (
    <>
      <nav aria-label="Điều hướng chính" className="glass-dense fixed inset-x-0 bottom-0 z-30 hidden items-stretch gap-1 rounded-none border-x-0 border-b-0 px-2 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] compact:flex">
        {main.map((item) => (
          <Link key={item.id} href={item.href} aria-current={item.id === page ? "page" : undefined} className={ITEM}>
            <Icon d={item.icon} size={22} />
            <span className="max-w-full truncate">{item.label}</span>
          </Link>
        ))}
        <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} aria-current={moreActive ? "page" : undefined} className={cn(ITEM, "cursor-pointer")}>
          <Icon d={NOTE_ICONS.more} size={22} strokeWidth={3} />
          <span>{MORE_LABEL}</span>
        </button>
      </nav>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-auto bottom-0 left-0 max-h-[85dvh] w-full translate-x-0 translate-y-0 rounded-b-none rounded-t-[22px] border-x-0 border-b-0 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
            <DialogTitle className="m-0 text-lg font-extrabold">{MORE_LABEL}</DialogTitle>
            <DialogCloseButton />
          </div>
          <nav aria-label="Các trang khác" className="grid grid-cols-3 gap-2 px-4 pb-3">
            {more.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={item.id === page ? "page" : undefined}
                className="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-card-line bg-card px-2 text-[13px] font-bold text-ink no-underline hover:bg-hover aria-[current=page]:bg-selected aria-[current=page]:text-selected-ink"
              >
                <Icon d={item.icon} size={24} />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            ))}
          </nav>
          <div className="px-5 pb-2">
            <FeedbackBox />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

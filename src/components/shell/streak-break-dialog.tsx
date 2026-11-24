"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { useRef } from "react";
import { Icon } from "@/components/icon";
import { Flame } from "@/components/streak-flame";
import { Button } from "@/components/ui/button";
import { FOCUS_ICONS } from "@/config/pomodoro";
import { useStreak } from "@/stores/streak-store";
import { useUi } from "@/stores/ui-store";

/**
 * "Chuỗi {n} ngày đã đứt": one button, Khôi phục, and a close X (Esc too). Closing leaves the break
 * pending (the popover keeps a Khôi phục button). Waits while the big clock is on screen.
 */
export function StreakBreakDialog() {
  const open = useStreak((s) => s.breakDialogOpen);
  const pending = useStreak((s) => s.pending);
  const restore = useStreak((s) => s.restore);
  const close = useStreak((s) => s.closeBreakDialog);
  const bigClock = useUi((s) => s.focusView);
  const restoreRef = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog.Root open={open && !!pending && !bigClock} onOpenChange={(next) => !next && close()}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-40 bg-[rgba(8,14,20,.5)] duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none" />
        <AlertDialog.Popup
          initialFocus={restoreRef}
          className="fixed top-1/2 left-1/2 z-40 flex w-[min(380px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-[22px] border border-card-line bg-menu px-6 pt-9 pb-6 text-center text-ink shadow-[0_24px_60px_rgba(0,0,0,.3)] outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none"
        >
          <AlertDialog.Close
            aria-label="Đóng"
            className="absolute top-2 right-2 grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover"
          >
            <Icon d={FOCUS_ICONS.close} size={18} />
          </AlertDialog.Close>
          <span data-streak="off">
            <Flame size={48} />
          </span>
          <AlertDialog.Title className="m-0 mt-1 text-xl leading-7 font-extrabold">Chuỗi {pending?.prev} ngày đã đứt</AlertDialog.Title>
          <AlertDialog.Description className="m-0 mb-3 text-[15px] leading-5 text-muted">
            Khôi phục để tiếp tục giữ chuỗi.
          </AlertDialog.Description>
          <Button ref={restoreRef} variant="primary" onClick={restore} className="min-h-12 w-full text-[15px]">
            Khôi phục
          </Button>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

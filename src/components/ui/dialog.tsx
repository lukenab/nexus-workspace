"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";

const CLOSE_ICON = "M18 6L6 18M6 6l12 12";

/**
 * Base UI dialog styled for Nexus: role="dialog", aria-modal, focus trap,
 * initial focus, focus returned on close, Esc and backdrop click to close.
 */
function Dialog(props: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogContent({ className, children, ...props }: DialogPrimitive.Popup.Props) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Backdrop
        data-slot="dialog-overlay"
        className="fixed inset-0 z-40 bg-[rgba(8,14,20,.45)] duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none"
      />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        aria-modal="true"
        className={cn(
          "fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100dvh-48px)] w-[min(640px,calc(100%-48px))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto rounded-[20px] *:shrink-0 border border-card-line bg-menu text-ink shadow-[0_24px_60px_rgba(0,0,0,.3)] outline-none",
          "duration-150 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle(props: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title data-slot="dialog-title" {...props} />;
}

/** 40px round "Đóng" button. */
function DialogCloseButton({ className }: { className?: string }) {
  return (
    <DialogPrimitive.Close
      aria-label="Đóng"
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full border-0 bg-card p-0 text-ink hover:bg-track",
        className,
      )}
    >
      <Icon d={CLOSE_ICON} size={18} />
    </DialogPrimitive.Close>
  );
}

const DialogClose = DialogPrimitive.Close;

export { Dialog, DialogContent, DialogTitle, DialogClose, DialogCloseButton };

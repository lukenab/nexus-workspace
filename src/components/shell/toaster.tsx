"use client";

import { useUi } from "@/stores/ui-store";

/** Bottom-center notice. The live region stays mounted so screen readers announce changes. */
export function Toaster() {
  const toast = useUi((s) => s.toast);
  const dismiss = useUi((s) => s.dismissToast);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-nav-h,0px)_+_24px)] z-50 flex justify-center px-5">
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex max-w-full items-center gap-4 rounded-[18px] border border-card-line bg-menu py-3 pr-3 pl-5 text-sm text-ink shadow-[0_10px_30px_rgba(0,0,0,.18)] duration-200 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none"
        >
          <p className="m-0">{toast.message}</p>
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                dismiss();
              }}
              className="min-h-9 shrink-0 rounded-pill border-0 bg-accent px-3.5 text-sm font-bold text-accent-ink hover:brightness-110"
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

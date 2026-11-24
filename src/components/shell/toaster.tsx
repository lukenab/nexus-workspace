"use client";

import { useUi } from "@/stores/ui-store";

/** Bottom-center notice. The live region stays mounted so screen readers announce changes. */
export function Toaster() {
  const toast = useUi((s) => s.toast);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-5">
      {toast && (
        <p
          key={toast.id}
          className="m-0 max-w-full rounded-[18px] border border-card-line bg-menu px-5 py-3 text-sm text-ink shadow-[0_10px_30px_rgba(0,0,0,.18)] duration-200 animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none"
        >
          {toast.message}
        </p>
      )}
    </div>
  );
}

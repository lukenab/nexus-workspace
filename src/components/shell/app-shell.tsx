"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";
import { ArriveEffect } from "@/components/shell/arrive-effect";
import { MusicDriver } from "@/components/providers/music-driver";
import { PomodoroDriver } from "@/components/providers/pomodoro-driver";
import { ReminderDriver } from "@/components/providers/reminder-driver";
import { StreakDriver } from "@/components/providers/streak-driver";
import { FocusView } from "@/components/relax/focus-view";
import { ScenicOverlay } from "@/components/shell/scenic-overlay";
import { MobileNav } from "@/components/shell/mobile-nav";
import { Sidebar } from "@/components/shell/sidebar";
import { StreakBreakDialog } from "@/components/shell/streak-break-dialog";
import { Toaster } from "@/components/shell/toaster";
import { Topbar } from "@/components/shell/topbar";
import { canScenic } from "@/config/scenic";
import { useCurrentPage } from "@/hooks/use-current-page";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useUi } from "@/stores/ui-store";

/**
 * One-screen app frame: scene → veil → sidebar + main. Lists scroll inside;
 * below 760px the page scrolls normally. State is exposed as data-attributes
 * (data-page, data-scenic, data-edge) for CSS variants. The big clock reuses
 * data-scenic: sidebar and main hide, the scene keeps moving.
 */
export function AppShell({ scene, children }: { scene: ReactNode; children: ReactNode }) {
  const page = useCurrentPage();
  const isRelax = page === "relax";
  const scenicPage = canScenic(page);
  const hydrated = usePersistedHydrated();
  const scenic = useUi((s) => s.scenic) && scenicPage;
  const focusOn = useUi((s) => s.focusView) && isRelax;
  const hidden = scenic || focusOn;
  const edge = useUi((s) => s.edge);
  const enterScenic = useUi((s) => s.enterScenic);
  const exitScenic = useUi((s) => s.exitScenic);
  const enterFocus = useUi((s) => s.enterFocus);
  const exitFocus = useUi((s) => s.exitFocus);

  // Leaving Relax (or any navigation) ends scenic mode and the big clock.
  useEffect(() => {
    useUi.getState().exitScenic();
    useUi.getState().leaveFocus();
  }, [page]);

  // Arriving on Relax while the Pomodoro runs goes straight to the big clock
  // (sidebar link, top-bar chip, or a reload on /relax).
  useEffect(() => {
    if (hydrated && isRelax && usePomodoro.getState().running) useUi.getState().enterFocus();
  }, [hydrated, isRelax]);

  useEffect(() => {
    if (!scenic) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exitScenic();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scenic, exitScenic]);

  // Clicking empty background on Relax or Cài đặt (mouse shortcut): leaves scenic mode / the big clock; otherwise
  // on Relax opens the big clock if the Pomodoro was started (running or paused mid-way), else scenic mode (on Cài đặt always scenic mode).
  const onBackgroundClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.bg !== "1") return;
    if (scenic) exitScenic();
    else if (focusOn) exitFocus();
    else if (isRelax && usePomodoro.getState().started) enterFocus(true);
    else if (scenicPage) enterScenic();
  };

  return (
    <div
      data-shell=""
      data-page={page}
      data-scenic={hidden ? "" : undefined}
      data-edge={scenic && edge ? "" : undefined}
      className="relative h-dvh min-h-[640px] overflow-hidden bg-bg text-ink compact:h-auto compact:overflow-clip"
    >
      <a
        href="#nx-main"
        className="sr-only z-50 rounded-pill bg-menu px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Bỏ qua tới nội dung chính
      </a>
      {scene}
      <div aria-hidden="true" className="nx-veil absolute inset-0 compact:fixed" />

      {/* Background click is a mouse shortcut. Keyboard users reach the big clock through "Bắt đầu"
          (Esc leaves it); scenic mode is a view-only mode with no keyboard entry. */}
      <div
        data-bg="1"
        onClick={onBackgroundClick}
        className="relative flex h-full flex-wrap items-stretch gap-5 p-5 compact:pb-[calc(var(--bottom-nav-h)_+_20px)]"
      >
        <Sidebar />
        <main
          id="nx-main"
          tabIndex={-1}
          data-bg="1"
          inert={hidden}
          className="nx-ui nx-scroll flex max-h-full min-w-0 flex-[999_1_560px] flex-col gap-4 overflow-y-auto scenic:pointer-events-none scenic:translate-y-3 scenic:opacity-0 compact:max-h-none compact:overflow-visible"
        >
          <Topbar />
          {children}
        </main>
      </div>

      {scenicPage && <ScenicOverlay active={scenic} />}
      {isRelax && <FocusView />}
      <MobileNav />
      <Toaster />
      <ArriveEffect />
      <PomodoroDriver />
      <StreakDriver />
      <ReminderDriver />
      <StreakBreakDialog />
      <MusicDriver />
    </div>
  );
}

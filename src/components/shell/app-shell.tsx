"use client";

import { useEffect, type MouseEvent, type ReactNode } from "react";
import { MusicDriver } from "@/components/providers/music-driver";
import { PomodoroDriver } from "@/components/providers/pomodoro-driver";
import { ScenicOverlay } from "@/components/shell/scenic-overlay";
import { Sidebar } from "@/components/shell/sidebar";
import { Toaster } from "@/components/shell/toaster";
import { Topbar } from "@/components/shell/topbar";
import { useCurrentPage } from "@/hooks/use-current-page";
import { useUi } from "@/stores/ui-store";

/**
 * One-screen app frame: scene → veil → sidebar + main. Lists scroll inside;
 * below 760px the page scrolls normally. State is exposed as data-attributes
 * (data-page, data-scenic, data-edge) for CSS variants.
 */
export function AppShell({ scene, children }: { scene: ReactNode; children: ReactNode }) {
  const page = useCurrentPage();
  const isRelax = page === "relax";
  const scenic = useUi((s) => s.scenic) && isRelax;
  const edge = useUi((s) => s.edge);
  const enterScenic = useUi((s) => s.enterScenic);
  const exitScenic = useUi((s) => s.exitScenic);

  // Leaving Relax (or any navigation) ends scenic mode.
  useEffect(() => {
    useUi.getState().exitScenic();
  }, [page]);

  useEffect(() => {
    if (!scenic) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exitScenic();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scenic, exitScenic]);

  // Clicking empty background toggles scenic mode on Relax.
  const onBackgroundClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).dataset.bg !== "1") return;
    if (scenic) exitScenic();
    else if (isRelax) enterScenic();
  };

  return (
    <div
      data-shell=""
      data-page={page}
      data-scenic={scenic ? "" : undefined}
      data-edge={scenic && edge ? "" : undefined}
      className="relative h-dvh min-h-[640px] overflow-hidden bg-bg text-ink compact:h-auto"
    >
      <a
        href="#nx-main"
        className="sr-only z-50 rounded-pill bg-menu px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Bỏ qua tới nội dung chính
      </a>
      {scene}
      <div aria-hidden="true" className="nx-veil absolute inset-0 compact:fixed" />

      {/* Background click is a mouse shortcut; keyboard users have the "Ngắm cảnh" button and Esc. */}
      <div
        data-bg="1"
        onClick={onBackgroundClick}
        className="relative flex h-full flex-wrap items-stretch gap-5 p-5"
      >
        <Sidebar />
        <main
          id="nx-main"
          tabIndex={-1}
          data-bg="1"
          inert={scenic}
          className="nx-ui nx-scroll flex max-h-full min-w-0 flex-[999_1_560px] flex-col gap-4 overflow-y-auto scenic:pointer-events-none scenic:translate-y-3 scenic:opacity-0 compact:max-h-none compact:overflow-visible"
        >
          <Topbar />
          {children}
        </main>
      </div>

      {isRelax && <ScenicOverlay active={scenic} />}
      <Toaster />
      <PomodoroDriver />
      <MusicDriver />
    </div>
  );
}

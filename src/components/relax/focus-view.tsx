"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { FOCUS_ICONS, FOCUS_LABEL, FOCUS_VIEW_DELAY_MS, POMODORO_MESSAGES, TIMER_ICONS } from "@/config/pomodoro";
import { MUSIC_ICONS } from "@/config/music";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { usePomodoroView } from "@/hooks/use-pomodoro-view";
import { useFocusTask } from "@/stores/focus-task-store";
import { useMusic } from "@/stores/music-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useUi } from "@/stores/ui-store";

const TYPING = new Set(["INPUT", "SELECT", "TEXTAREA"]);
const INTERACTIVE = new Set([...TYPING, "BUTTON", "A"]);
const POINTER_THROTTLE_MS = 150;

function toggleFullscreen() {
  const denied = () => useUi.getState().notify(POMODORO_MESSAGES.fullscreenDenied);
  try {
    const result = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    result.catch(denied);
  } catch {
    denied();
  }
}

/**
 * Big clock for Relax (SPEC 6 "focus view"). The shell hides the sidebar and main (data-scenic),
 * the scene keeps moving. Also owns the auto-entry: 10 s after Bắt đầu/Tiếp tục, unless the user left it.
 */
export function FocusView() {
  const hydrated = usePersistedHydrated();
  const active = useUi((s) => s.focusView);
  const snooze = useUi((s) => s.focusSnooze);
  const startAt = useUi((s) => s.focusStartAt);
  const ctrl = useUi((s) => s.focusCtrl);
  const running = usePomodoro((s) => s.running);
  const { p, progress, time, phaseLabel, playLabel } = usePomodoroView();
  const focusTask = useFocusTask((s) => s.task);
  const track = useMusic((s) => (s.player.playing ? s.player.track : null));
  const rootRef = useRef<HTMLDivElement>(null);
  const wasActive = useRef(false);

  // Auto-entry: one timeout (no extra interval), counted from the last Bắt đầu/Tiếp tục press.
  useEffect(() => {
    if (!hydrated || !running || active || snooze) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = (delay: number) => {
      timer = setTimeout(() => {
        // A modal is open: try again shortly instead of covering it.
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) arm(1000);
        else useUi.getState().enterFocus();
      }, delay);
    };
    arm(Math.max(0, startAt + FOCUS_VIEW_DELAY_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [hydrated, running, active, snooze, startAt]);

  // Keyboard focus moves into the big clock when it opens, and back to "Bắt đầu" when it closes.
  useEffect(() => {
    if (active) rootRef.current?.focus({ preventScroll: true });
    else if (wasActive.current) requestAnimationFrame(() => document.getElementById("nx-pom-play")?.focus());
    wasActive.current = active;
  }, [active]);

  // Controls vanished while one of them had focus: keep keyboard focus inside the big clock.
  useEffect(() => {
    if (active && !ctrl && document.activeElement === document.body) rootRef.current?.focus({ preventScroll: true });
  }, [active, ctrl]);

  // Pointer activity reveals the controls; Space / F / Esc.
  useEffect(() => {
    if (!active) return;
    let last = 0;
    const onPointer = (e: PointerEvent) => {
      const now = Date.now();
      if (e.type === "pointermove" && now - last < POINTER_THROTTLE_MS) return;
      last = now;
      useUi.getState().showFocusCtrl();
    };
    const onKey = (e: KeyboardEvent) => {
      const ui = useUi.getState();
      if (e.key === "Escape") {
        e.preventDefault();
        ui.exitFocus();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement).tagName;
      if (e.key === "Tab") ui.showFocusCtrl();
      // Space on a focused button/link already activates it.
      else if (e.key === " " && !INTERACTIVE.has(tag)) {
        e.preventDefault();
        usePomodoro.getState().toggle();
        ui.showFocusCtrl();
      } else if ((e.key === "f" || e.key === "F") && !TYPING.has(tag)) toggleFullscreen();
    };
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [active]);

  if (!active) return null;

  const label = `${phaseLabel}, còn ${time}`;
  const { toggle, reset } = usePomodoro.getState();
  const pill = "border-panel-line bg-panel backdrop-blur-[16px]";

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label="Đồng hồ Pomodoro"
      tabIndex={-1}
      data-phase={p.phase}
      className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center outline-none"
    >
      <div className="relative flex flex-col items-center gap-2.5 rounded-full bg-[radial-gradient(closest-side,var(--clock-scrim),transparent)] px-[clamp(24px,6vw,90px)] py-[clamp(36px,4vw,60px)] text-white duration-300 animate-in fade-in-0 motion-reduce:animate-none">
        <div className="flex items-center gap-2.5 text-[clamp(18px,2vw,28px)] font-medium [text-shadow:0_1px_10px_rgba(0,0,0,.35)]">
          <Icon d={FOCUS_ICONS.alarm} size={30} strokeWidth={1.8} />
          <span className="font-medium tracking-[.14em] uppercase">{FOCUS_LABEL[p.phase]}</span>
          {!p.running && <span className="font-semibold opacity-90">· Đã tạm dừng</span>}
        </div>
        <div
          role="timer"
          aria-live="off"
          aria-label={label}
          className="text-[clamp(96px,15vw,210px)] leading-none font-light tracking-[-0.03em] tabular-nums [text-shadow:0_2px_20px_rgba(0,0,0,.35)]"
        >
          {time}
        </div>
        {focusTask && p.phase === "focus" && (
          <div className="max-w-[min(520px,70vw)] truncate text-[clamp(15px,1.4vw,20px)] font-semibold [text-shadow:0_1px_10px_rgba(0,0,0,.35)]" title={focusTask.title}>
            {focusTask.title}
          </div>
        )}
        <div aria-hidden="true" className="h-1 w-[min(520px,60vw)] overflow-hidden rounded-sm bg-white/30">
          {/* width is data (progress of the phase) */}
          <div
            className="h-full rounded-sm bg-(--phase) transition-[width] duration-1000 ease-linear motion-reduce:transition-none"
            style={{ width: `${(progress * 100).toFixed(2)}%` }}
          />
        </div>
        {track && (
          <div className="mt-1 flex items-center gap-2 text-sm opacity-90 [text-shadow:0_1px_10px_rgba(0,0,0,.35)]">
            <Icon d={MUSIC_ICONS.note} size={15} strokeWidth={1.9} />
            <span className="max-w-[min(520px,70vw)] truncate">
              {track.title} · {track.artist}
            </span>
          </div>
        )}
      </div>

      {ctrl && (
        <>
          <div
            role="toolbar"
            aria-label="Điều khiển Pomodoro"
            onFocus={() => useUi.getState().showFocusCtrl()}
            onKeyDown={() => useUi.getState().showFocusCtrl()}
            className="pointer-events-auto absolute bottom-10 left-1/2 z-[4] flex -translate-x-1/2 flex-wrap justify-center gap-2 duration-200 animate-in fade-in-0 motion-reduce:animate-none"
          >
            <Button onClick={toggle} className={pill}>
              <Icon d={p.running ? TIMER_ICONS.pause : TIMER_ICONS.play} size={16} strokeWidth={2.2} />
              {playLabel}
            </Button>
            <Button onClick={reset} className={pill}>
              <Icon d={FOCUS_ICONS.reset} size={16} strokeWidth={1.9} />
              Đặt lại
            </Button>
            <Button onClick={toggleFullscreen} className={pill}>
              <Icon d={FOCUS_ICONS.fullscreen} size={16} strokeWidth={1.9} />
              Toàn màn hình
            </Button>
            <Button onClick={() => useUi.getState().exitFocus()} className={pill}>
              <Icon d={FOCUS_ICONS.close} size={16} strokeWidth={1.9} />
              Thoát
            </Button>
          </div>
          <p className="absolute bottom-3 left-1/2 z-[4] m-0 -translate-x-1/2 rounded-pill bg-panel px-3 py-0.5 text-xs whitespace-nowrap text-muted backdrop-blur-[16px]">
            Space: tạm dừng · F: toàn màn hình · Esc: thoát
          </p>
        </>
      )}
    </div>
  );
}

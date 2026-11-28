"use client";

import { useEffect, useRef } from "react";
import { NAV_BY_ID } from "@/config/navigation";
import { PHASE_LABEL, POMODORO_TOAST_MS } from "@/config/pomodoro";
import { useCurrentPage } from "@/hooks/use-current-page";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useSecond } from "@/hooks/use-second";
import { playChime } from "@/lib/chime";
import { formatCountdown } from "@/lib/format-date";
import { pomodoroRemaining } from "@/lib/pomodoro";
import { useFocusMusic } from "@/stores/focus-music-store";
import { useMusic } from "@/stores/music-store";
import { usePomodoro } from "@/stores/pomodoro-store";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

/**
 * Runs the Pomodoro app-wide (mounted once in AppShell): on the shared 1 s ticker it
 * advances finished phases (focus ↔ nghỉ, always running on), then reacts to phase changes (toast, chime, music, the focus music) and
 * keeps the browser tab title as "mm:ss · Tập trung · Nexus" while running.
 */
export function PomodoroDriver() {
  const hydrated = usePersistedHydrated();
  const running = usePomodoro((s) => s.running);
  const phase = usePomodoro((s) => s.phase);
  const page = useCurrentPage();
  const second = useSecond(hydrated && running);
  const titled = useRef(false);

  // Advance when the phase has run out (also catches up after a reload or a sleeping tab).
  useEffect(() => {
    if (hydrated && running) usePomodoro.getState().tick();
  }, [hydrated, running, second]);

  // Side effects of every phase change. Music and chime never overlap:
  //   break starts → music pauses, then the chime;  break ends → the chime, then music resumes.
  useEffect(
    () =>
      usePomodoro.subscribe((s, prev) => {
        // Đặt lại forgets that the Pomodoro paused the music (nothing to resume later).
        if (prev.started && !s.started) useMusic.setState({ pausedByPomo: false });

        const ev = s.lastEvent;
        // Start, pause and reset by hand: the focus music follows "a focus phase is running" (a phase that ran out is handled below).
        const active = s.running && s.phase === "focus";
        if (active !== (prev.running && prev.phase === "focus") && (!ev || ev === prev.lastEvent)) useFocusMusic.getState().onPomodoro(active);
        if (!ev || ev === prev.lastEvent) return;
        useUi.getState().notify(ev.message, POMODORO_TOAST_MS);

        const isFocus = s.phase === "focus";
        if (!isFocus) {
          useMusic.getState().onPomodoroPhase(false, s.running);
          useFocusMusic.getState().onPomodoro(false);
        }
        const chimed = useSettings.getState().chime ? playChime() : Promise.resolve();
        if (isFocus) {
          void chimed.then(() => {
            // Resume only if the user did not pause or reset the Pomodoro during the chime.
            const now = usePomodoro.getState();
            if (now.phase === "focus" && now.running) {
              useMusic.getState().onPomodoroPhase(true, true);
              useFocusMusic.getState().onPomodoro(true);
            }
          });
        }
      }),
    [],
  );

  // Tab title while running; restore the page title once it stops.
  useEffect(() => {
    if (!hydrated) return;
    if (running) {
      const left = pomodoroRemaining(usePomodoro.getState(), Date.now());
      document.title = `${formatCountdown(Math.ceil(left / 1000))} · ${PHASE_LABEL[phase]} · Nexus`;
      titled.current = true;
    } else if (titled.current) {
      document.title = `${NAV_BY_ID[page].label} · Nexus`;
      titled.current = false;
    }
  }, [hydrated, running, phase, page, second]);

  return null;
}

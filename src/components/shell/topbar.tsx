"use client";

import { Icon } from "@/components/icon";
import { LiveDate } from "@/components/live-date";
import { AvatarMenu } from "@/components/shell/avatar-menu";
import { PomodoroChip } from "@/components/shell/pomodoro-chip";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { NAV_BY_ID } from "@/config/navigation";
import { useCurrentPage } from "@/hooks/use-current-page";
import { useNotes } from "@/stores/notes-store";
import { selectTodayLeft, useTasks } from "@/stores/tasks-store";
import { useUi } from "@/stores/ui-store";

export function Topbar() {
  const page = useCurrentPage();
  const left = useTasks(selectTodayLeft);
  const addSample = useTasks((s) => s.addSample);
  const openNewNote = useNotes((s) => s.openNewNote);
  const enterScenic = useUi((s) => s.enterScenic);
  const isRelax = page === "relax";
  // Kế hoạch has its own "+ Việc mới"; on Ghi chú the action creates a note.
  const showAdd = !isRelax && page !== "settings" && page !== "plan";
  const isNotes = page === "note";

  return (
    <header className="glass relative z-[5] flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-[22px] py-4">
      <div>
        <h1 className="m-0 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">{NAV_BY_ID[page].label}</h1>
        <p className="mt-0.5 text-sm text-muted">
          <LiveDate format="longDate" /> · {left} việc hôm nay còn lại
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {isRelax && (
          <Button variant="primary" onClick={enterScenic}>
            <Icon d={ICONS.eye} size={18} strokeWidth={2} />
            Ngắm cảnh
          </Button>
        )}
        {showAdd && (
          <Button variant="primary" onClick={isNotes ? openNewNote : addSample}>
            {isNotes ? "+ Ghi chú mới" : "+ Thêm việc"}
          </Button>
        )}
        <PomodoroChip />
        <ThemeToggle />
        <AvatarMenu />
      </div>
    </header>
  );
}

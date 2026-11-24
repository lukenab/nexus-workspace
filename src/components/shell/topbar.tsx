"use client";

import { Icon } from "@/components/icon";
import { LiveDate } from "@/components/live-date";
import { AvatarMenu } from "@/components/shell/avatar-menu";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { NAV_BY_ID } from "@/config/navigation";
import { useCurrentPage } from "@/hooks/use-current-page";
import { selectTodayLeft, useTasks } from "@/stores/tasks-store";
import { useUi } from "@/stores/ui-store";

export function Topbar() {
  const page = useCurrentPage();
  const left = useTasks(selectTodayLeft);
  const addSample = useTasks((s) => s.addSample);
  const enterScenic = useUi((s) => s.enterScenic);
  const isRelax = page === "relax";
  const showAdd = !isRelax && page !== "settings" && page !== "plan";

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
          <Button variant="primary" onClick={addSample}>
            + Thêm việc
          </Button>
        )}
        <ThemeToggle />
        <AvatarMenu />
      </div>
    </header>
  );
}

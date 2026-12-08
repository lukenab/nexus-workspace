import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SettingRowProps = {
  /** id of the title element, used by the control's aria-labelledby / aria-describedby. */
  id: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
  className?: string;
  /** For a control that needs more than the usual 300px to stay on one line. */
  controlClassName?: string;
};

/** Title + description on the left, control right-aligned. Rows are separated by the parent (divide-y). */
export function SettingRow({ id, title, description, children, className, controlClassName }: SettingRowProps) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3.5", className)}>
      <div className="min-w-0 flex-[1_1_200px]">
        <div id={id} className="text-sm font-bold">
          {title}
        </div>
        <div id={`${id}-desc`} className="mt-0.5 text-[13px] leading-[1.45] text-muted">
          {description}
        </div>
      </div>
      <div className={cn("flex min-w-0 flex-[0_1_300px] flex-wrap items-center justify-end gap-2", controlClassName)}>{children}</div>
    </div>
  );
}

/** Value readout next to a slider ("10%", "4 px", "Sống động"). */
export function SettingValue({ children }: { children: ReactNode }) {
  return <span className="flex-[0_0_74px] text-right whitespace-nowrap text-sm font-semibold tabular-nums">{children}</span>;
}

export const settingRowsClass = "divide-y divide-card-line";

import type { ComponentProps } from "react";
import { COURSE_LABEL, PRIORITY_LABEL, STATUS_LABEL } from "@/config/plan";
import { courseAttr, courseStyle } from "@/lib/plan-course";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import type { Course, PlanPriority, PlanStatus } from "@/types/nexus";

/** Shared pill shape; colors come from [data-course|status|prio] in globals.css. */
export const pillClass =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-0.5 text-[12.5px] font-bold";

export function CoursePill({ course }: { course: Course }) {
  const customCourses = usePlan((s) => s.customCourses);
  return (
    // The inline style only carries the color variables of courses the user added.
    <span data-course={courseAttr(course)} style={courseStyle(course, customCourses)} className={pillClass}>
      {COURSE_LABEL(course)}
    </span>
  );
}

export function PriorityPill({ prio }: { prio: PlanPriority }) {
  return (
    <span data-prio={prio} className={pillClass}>
      {PRIORITY_LABEL[prio]}
    </span>
  );
}

/** Status pill; as a button it cycles the status. */
export function StatusPill({
  status,
  className,
  ...props
}: { status: PlanStatus } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-status={status}
      className={cn(pillClass, "min-h-[30px] border-0 hover:brightness-95", className)}
      {...props}
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-(--pill-dot)" />
      {STATUS_LABEL[status]}
    </button>
  );
}

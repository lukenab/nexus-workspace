"use client";

import { pillClass } from "@/components/plan-table/pills";
import { COURSE_LABEL } from "@/config/plan";
import { courseAttr, courseStyle } from "@/lib/plan-course";
import { usePlan } from "@/stores/plan-store";
import type { Course } from "@/types/nexus";

/** Read-only course pill (same colors as the plan table's Môn column; "Cá nhân" when empty). */
export function CourseBadge({ course }: { course: Course }) {
  const customCourses = usePlan((s) => s.customCourses);
  return (
    // The inline style only carries the color variables of courses the user added.
    <span data-course={courseAttr(course)} style={courseStyle(course, customCourses)} className={pillClass}>
      {COURSE_LABEL(course)}
    </span>
  );
}

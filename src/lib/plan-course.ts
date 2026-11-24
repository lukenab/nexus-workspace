import type { CSSProperties } from "react";
import { COURSE_PALETTE, COURSES } from "@/config/plan";
import type { Course } from "@/types/nexus";

/** Value for the pill's data-course attribute: "personal" for none, "custom" for added courses, else the code. */
export function courseAttr(course: Course): string {
  if (!course) return "personal";
  return COURSES.includes(course) ? course : "custom";
}

/**
 * Inline color variables for a course the user added ([data-course="custom"] reads them in globals.css).
 * Default courses and "Cá nhân" return undefined: their colors are plain CSS.
 */
export function courseStyle(course: Course, customCourses: string[]): CSSProperties | undefined {
  if (!course || COURSES.includes(course)) return undefined;
  const i = Math.max(0, customCourses.indexOf(course));
  const color = COURSE_PALETTE[i % COURSE_PALETTE.length];
  return { "--course-bg": color.bg, "--course-fg": color.fg } as CSSProperties;
}

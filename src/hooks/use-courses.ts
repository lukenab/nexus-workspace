"use client";

import { useMemo } from "react";
import { COURSES } from "@/config/plan";
import { usePlan } from "@/stores/plan-store";

/** Every course a task can have: the defaults followed by the ones the user added. */
export function useCourses() {
  const customCourses = usePlan((s) => s.customCourses);
  return useMemo(() => ({ courses: [...COURSES, ...customCourses], customCourses }), [customCourses]);
}

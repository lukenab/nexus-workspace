"use client";

import type { CSSProperties } from "react";
import { pillClass } from "@/components/plan-table/pills";
import { SUBJECT_COPY } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { pillColors } from "@/lib/subjects";

/** Inline pill colors of a subject (the CSS reads --pill-bg / --pill-fg; "Cá nhân" has its own rule). */
export const subjectPillStyle = (color: string): CSSProperties => {
  const { bg, fg } = pillColors(color);
  return { "--pill-bg": bg, "--pill-fg": fg } as CSSProperties;
};

/** Read-only subject pill (same colors as the plan table's Môn column; "Cá nhân" when there is no subject). */
export function CourseBadge({ subjectId }: { subjectId: string | null }) {
  const { byId } = useSubjectList();
  const subject = byId(subjectId);
  return subject ? (
    <span data-course="subject" style={subjectPillStyle(subject.color)} className={pillClass}>
      {subject.name}
    </span>
  ) : (
    <span data-course="personal" className={pillClass}>
      {SUBJECT_COPY.personal}
    </span>
  );
}

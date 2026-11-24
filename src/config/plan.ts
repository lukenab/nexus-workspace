import type { Course, CourseCode, PlanFilter, PlanPriority, PlanStatus, Quote } from "@/types/nexus";

/** Select options in the task dialog ('' = Cá nhân). Pill colors live in globals.css ([data-course]). */
export const COURSES: CourseCode[] = ["SWD392", "MMA301", "SDN302", "EXE101"];
export const COURSE_LABEL = (c: Course) => c || "Cá nhân";
/** data-course value for CSS. */
export const courseKey = (c: Course) => c || "personal";

export const STATUS_LABEL: Record<PlanStatus, string> = {
  todo: "Chưa bắt đầu",
  doing: "Đang thực hiện",
  done: "Xong",
};
export const STATUS_ORDER: PlanStatus[] = ["todo", "doing", "done"];
export const STATUS_NEXT: Record<PlanStatus, PlanStatus> = { todo: "doing", doing: "done", done: "todo" };

export const PRIORITY_LABEL: Record<PlanPriority, string> = { high: "Cao", mid: "Trung bình", low: "Thấp" };
export const PRIORITY_ORDER: PlanPriority[] = ["high", "mid", "low"];

export const PLAN_FILTERS: { id: PlanFilter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "open", label: "Chưa xong" },
  { id: "late", label: "Quá hạn" },
];

/** Editable, persisted. Shown under the table title. */
export const DEFAULT_QUOTE: Quote = {
  text: "Success isn’t always about greatness. It’s about consistency. Consistent hard work leads to success. Greatness will come.",
  by: "Dwayne Johnson",
};

/** Defaults for a task created from "+ Việc mới". */
export const NEW_TASK_DEFAULTS = { course: "" as Course, status: "todo" as PlanStatus, prio: "mid" as PlanPriority, time: "20:00" };

export const PLAN_MESSAGES = {
  deleted: "Đã xóa việc.",
  quoteEmpty: "Câu trích dẫn không được để trống.",
  empty: "Không có việc nào khớp bộ lọc.",
  untitled: "Chưa đặt tên",
} as const;

export const PLAN_ICONS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  close: "M18 6L6 18M6 6l12 12",
  alarm: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M5 3L2 6M22 6l-3-3",
  link: "M10 14a4 4 0 0 1 0-5.7l3-3a4 4 0 0 1 5.7 5.7l-1.5 1.5M14 10a4 4 0 0 1 0 5.7l-3 3a4 4 0 0 1-5.7-5.7l1.5-1.5",
  clip: "M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6",
} as const;

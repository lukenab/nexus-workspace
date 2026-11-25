import type { Course, CourseCode, PlanColumnId, PlanFilter, PlanPriority, PlanStatus, Quote } from "@/types/nexus";

/** Default courses ('' = Cá nhân). Their pill colors live in globals.css ([data-course]). Courses the user adds are stored in the plan store. */
export const COURSES: CourseCode[] = ["SWD392", "MMA301", "SDN302", "EXE101"];

/** Longest name accepted by "+ Môn mới…". */
export const COURSE_NAME_MAX = 12;

/**
 * Colors for courses the user adds (pastel pills, same in light and dark, text >= 4.5:1 on its background).
 * Picked by the course's index in `customCourses`, round-robin.
 */
export const COURSE_PALETTE: { bg: string; fg: string }[] = [
  { bg: "#fde3cf", fg: "#8a3d0b" },
  { bg: "#d3eef0", fg: "#17606a" },
  { bg: "#f9dcea", fg: "#8a2a58" },
  { bg: "#f4ecc4", fg: "#6b5a00" },
  { bg: "#e2efc9", fg: "#46621a" },
  { bg: "#e1e3f5", fg: "#3f4590" },
];
export const COURSE_LABEL = (c: Course) => c || "Cá nhân";

export const STATUS_LABEL: Record<PlanStatus, string> = {
  todo: "Chưa bắt đầu",
  doing: "Đang thực hiện",
  done: "Xong",
};
export const STATUS_ORDER: PlanStatus[] = ["todo", "doing", "done"];

export const PRIORITY_LABEL: Record<PlanPriority, string> = { high: "Cao", mid: "Trung bình", low: "Thấp" };
export const PRIORITY_ORDER: PlanPriority[] = ["high", "mid", "low"];

/** Plan table columns after the fixed first one: label, narrowest/widest and default width (px). */
export const PLAN_COLUMNS: { id: PlanColumnId; label: string; min: number; max: number; def: number }[] = [
  { id: "title", label: "Tên việc", min: 160, max: 640, def: 300 },
  { id: "course", label: "Môn", min: 76, max: 240, def: 104 },
  { id: "status", label: "Trạng thái", min: 124, max: 300, def: 156 },
  { id: "prio", label: "Ưu tiên", min: 92, max: 240, def: 116 },
  { id: "when", label: "Ngày giờ", min: 112, max: 300, def: 150 },
  { id: "note", label: "Mô tả", min: 140, max: 900, def: 300 },
];
/** Width of the first column (expand chevron + tick box). */
export const PLAN_LEAD_COL = 84;
/** Arrow-key resize steps (px), plain and with Shift. */
export const COLUMN_STEP = 10;
export const COLUMN_STEP_BIG = 40;

export const PLAN_FILTERS: { id: PlanFilter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "open", label: "Chưa xong" },
  { id: "late", label: "Quá hạn" },
];

/** Editable, persisted. Shown under the table title. */
export const DEFAULT_QUOTE: Quote = {
  text: "Success isn’t always about greatness. It’s about consistency. Consistent hard work leads to success. Greatness will come. — Dwayne Johnson",
};

/** Defaults for a task created from "+ Việc mới". */
export const NEW_TASK_DEFAULTS = { course: "" as Course, status: "todo" as PlanStatus, prio: "mid" as PlanPriority, time: "20:00" };

export const PLAN_MESSAGES = {
  deleted: "Đã xóa việc.",
  undo: "Hoàn tác",
  duplicated: "Đã nhân bản việc.",
  linkCopied: "Đã sao chép liên kết.",
  linkFailed: "Không sao chép được liên kết.",
  quoteEmpty: "Câu trích dẫn không được để trống.",
  empty: "Không có việc nào khớp bộ lọc.",
  untitled: "Chưa đặt tên",
  courseEmpty: "Nhập tên môn.",
  courseDuplicate: "Môn này đã có.",
} as const;

export const PLAN_ICONS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  plus: "M12 5v14M5 12h14",
  close: "M18 6L6 18M6 6l12 12",
  alarm: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M5 3L2 6M22 6l-3-3",
  link: "M10 14a4 4 0 0 1 0-5.7l3-3a4 4 0 0 1 5.7 5.7l-1.5 1.5M14 10a4 4 0 0 1 0 5.7l-3 3a4 4 0 0 1-5.7-5.7l1.5-1.5",
  clip: "M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6",
} as const;

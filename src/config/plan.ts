import type { PlanColumnId, PlanFilter, PlanPriority, PlanStatus, Quote } from "@/types/nexus";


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
  { id: "when", label: "Hạn chót", min: 112, max: 300, def: 150 },
  { id: "note", label: "Mô tả", min: 140, max: 900, def: 300 },
];
/** Width of the first column (select box + expand chevron). */
export const PLAN_LEAD_COL = 72;
/** Arrow-key resize steps (px), plain and with Shift. */
export const COLUMN_STEP = 10;
export const COLUMN_STEP_BIG = 40;

/** The bar that appears under the table when rows are selected (like the one in Jira). */
export const SELECTION_COPY = {
  label: "Việc đã chọn",
  count: (n: number) => `${n} việc đã chọn`,
  done: "Hoàn thành",
  doneMany: (n: number) => `Đã hoàn thành ${n} việc`,
  archive: "Lưu trữ",
  remove: "Xóa",
  clear: "Bỏ chọn",
  select: (title: string) => `Chọn: ${title}`,
  deselect: (title: string) => `Bỏ chọn: ${title}`,
  all: "Chọn tất cả",
  none: "Bỏ chọn tất cả",
} as const;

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
export const NEW_TASK_DEFAULTS = { subjectId: null as string | null, status: "todo" as PlanStatus, prio: "mid" as PlanPriority, time: "20:00" };

export const PLAN_MESSAGES = {
  deleted: "Đã xóa việc.",
  undo: "Hoàn tác",
  duplicated: "Đã nhân bản việc.",
  linkCopied: "Đã sao chép liên kết.",
  linkFailed: "Không sao chép được liên kết.",
  quoteEmpty: "Câu trích dẫn không được để trống.",
  empty: "Không có việc nào khớp bộ lọc.",
  untitled: "Chưa đặt tên",
} as const;

export const PLAN_ICONS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
  /** Three lines getting shorter: the "Lọc" button. */
  filter: "M3 6h18M6 12h12M10 18h4",
  plus: "M12 5v14M5 12h14",
  close: "M18 6L6 18M6 6l12 12",
  alarm: "M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M5 3L2 6M22 6l-3-3",
  link: "M10 14a4 4 0 0 1 0-5.7l3-3a4 4 0 0 1 5.7 5.7l-1.5 1.5M14 10a4 4 0 0 1 0 5.7l-3 3a4 4 0 0 1-5.7-5.7l1.5-1.5",
  clip: "M21 11.5l-8.5 8.5a5 5 0 0 1-7-7L14 4.5a3.3 3.3 0 0 1 4.7 4.7L10.2 17.7a1.7 1.7 0 0 1-2.4-2.4L15.5 7.6",
} as const;

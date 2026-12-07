import type { DatePreset, FilterField } from "@/lib/plan-filter";

/** The fields the "Lọc" button of Kế hoạch offers, in the order of the list. */
export const FILTER_FIELDS: { id: FilterField; label: string; kind: "text" | "choice" | "date" | "flag" }[] = [
  { id: "title", label: "Tên việc", kind: "text" },
  { id: "subject", label: "Môn", kind: "choice" },
  { id: "status", label: "Trạng thái", kind: "choice" },
  { id: "prio", label: "Ưu tiên", kind: "choice" },
  { id: "date", label: "Hạn chót", kind: "date" },
  { id: "note", label: "Mô tả", kind: "text" },
  { id: "star", label: "Quan trọng", kind: "flag" },
  { id: "links", label: "Ghi chú liên kết", kind: "flag" },
  { id: "subs", label: "Việc con", kind: "flag" },
];

export const FILTER_FIELD_LABEL = Object.fromEntries(FILTER_FIELDS.map((f) => [f.id, f.label])) as Record<FilterField, string>;

/** Hạn chót, in the order they are listed in: days, then weeks, then months, then the two that are not a span. */
export const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "today", label: "Hôm nay" },
  { id: "tomorrow", label: "Ngày mai" },
  { id: "thisWeek", label: "Tuần này" },
  { id: "nextWeek", label: "Tuần sau" },
  { id: "lastWeek", label: "Tuần trước" },
  { id: "thisMonth", label: "Tháng này" },
  { id: "nextMonth", label: "Tháng sau" },
  { id: "lastMonth", label: "Tháng trước" },
  { id: "late", label: "Quá hạn" },
  { id: "none", label: "Không có ngày" },
];
export const DATE_PRESET_LABEL = Object.fromEntries(DATE_PRESETS.map((p) => [p.id, p.label])) as Record<DatePreset, string>;

export const FILTER_COPY = {
  button: "Lọc",
  buttonOn: (n: number) => `Lọc, đang có ${n} điều kiện`,
  searchField: "Lọc theo…",
  noField: "Không có trường nào khớp.",
  back: "Quay lại danh sách trường",
  text: (label: string) => `${label} có chứa…`,
  rangeFrom: "Chọn ngày bắt đầu",
  rangeTo: "Chọn ngày kết thúc",
  rangeOpen: "Chọn khoảng ngày…",
  rangeLabel: "Khoảng ngày",
  yes: "Có",
  no: "Không",
  remove: "Bỏ điều kiện này",
  clear: "Xóa lọc",
  chipsLabel: "Điều kiện lọc đang bật",
  chipEdit: (label: string, value: string) => `${label}: ${value}. Bấm để sửa`,
  chipRemove: (label: string) => `Bỏ lọc ${label}`,
} as const;

import type { SettingsTab, TaskGroup, ThemeMode } from "@/types/nexus";

/** Dot colors come from --dot-* tokens via [data-dot] (globals.css). */
export const TASK_GROUPS: { k: TaskGroup; t: string }[] = [
  { k: "over", t: "Quá hạn" },
  { k: "today", t: "Hôm nay" },
  { k: "soon", t: "Sắp tới" },
];



export const REMIND_TIMES = ["06:30", "07:00", "08:00", "09:00"];
/** The quick choices of "Nhắc trước" in Cài đặt (minutes); anything else is set with "Tùy chỉnh" (a whole number of minutes, hours or days, up to a week). */
export const REMIND_QUICK = [0, 15, 30];
export const REMIND_SPAN_COPY = {
  custom: "Tùy chỉnh",
  number: "Số",
  unit: "Đơn vị",
  apply: "Áp dụng",
  more: "Tăng 1",
  less: "Giảm 1",
  errors: {
    empty: "Hãy nhập một số.",
    whole: "Chỉ nhập số nguyên, ví dụ 45.",
    min: "Ít nhất 1.",
    max: "Nhắc trước tối đa 7 ngày.",
  },
} as const;
/** The hours of the quiet hours: when they start (evening) and when they end (morning). */
export const QUIET_FROM_TIMES = ["20:00", "21:00", "22:00", "23:00"];
export const QUIET_TO_TIMES = ["06:00", "07:00", "08:00", "09:00"];
/** What the person can ask for a task, in the order of its menu: `null` = the default of the settings, -1 = no reminder, then the minutes before the time of the task. */
export const TASK_REMIND_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Theo cài đặt" },
  { value: -1, label: "Không nhắc" },
  { value: 0, label: "Đúng giờ" },
  { value: 5, label: "5 phút trước" },
  { value: 15, label: "15 phút trước" },
  { value: 30, label: "30 phút trước" },
  { value: 60, label: "1 giờ trước" },
  { value: 1440, label: "1 ngày trước" },
];

export const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: "light", label: "Sáng" },
  { id: "dark", label: "Tối" },
  { id: "auto", label: "Tự động" },
];

export const SETTINGS_TABS: { id: SettingsTab; label: string; icon: string; desc: string }[] = [
  {
    id: "ui",
    label: "Giao diện",
    icon: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01",
    desc: "Chủ đề, cảnh nền và chuyển động. Áp dụng cho mọi trang.",
  },
  {
    id: "remind",
    label: "Nhắc việc",
    icon: "M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
    desc: "Giờ nhắc mặc định và cách Nexus báo cho bạn.",
  },
  {
    id: "learn",
    label: "Học tập",
    icon: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13",
    desc: "Số mục mỗi ngày trong lượt ôn của Học tập.",
  },
  {
    id: "notify",
    label: "Thông báo",
    icon: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0M4 2C2.8 3.7 2 5.7 2 8M22 8c0-2.3-.8-4.3-2-6",
    desc: "Chọn những gì chuông trên thanh trên cùng được báo cho bạn.",
  },
  {
    id: "account",
    label: "Tài khoản",
    icon: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
    desc: "Thông tin đăng nhập và dữ liệu của bạn.",
  },
];

/** Shown wherever a real backend would be needed. */
export const MESSAGES = {
  cleared: "Đã xóa dữ liệu mẫu.",
  scenicHint: "Rê chuột sang mép trái, nhấn Esc hoặc chạm màn hình để hiện lại",
} as const;

/** Sample profile until real sign-in exists. */
export const PROFILE = { name: "Luke", initial: "L", provider: "Đăng nhập bằng Google" } as const;

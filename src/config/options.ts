import type { SettingsTab, SoundId, TagName, TaskGroup, ThemeMode } from "@/types/nexus";

export const TASK_GROUPS: { k: TaskGroup; t: string; dotVar: string }[] = [
  { k: "over", t: "Quá hạn", dotVar: "--dot-overdue" },
  { k: "today", t: "Hôm nay", dotVar: "--dot-today" },
  { k: "soon", t: "Sắp tới", dotVar: "--dot-soon" },
];

/** tag -> CSS variable prefix in tokens (--tag-{x}-bg / --tag-{x}-fg) */
export const TAG_VARS: Record<TagName, string> = {
  "Thiết kế": "design",
  "Dự án": "project",
  Gym: "gym",
  "Tiếng Anh": "english",
  "Thói quen": "habit",
  "Học tập": "study",
};

export const SOUNDS: { id: SoundId; label: string; icon: string }[] = [
  { id: "rain", label: "Mưa", icon: "M20 16.6A5 5 0 0 0 18 7h-1.3A8 8 0 1 0 4 15.2M8 19v2M8 13v2M16 19v2M16 13v2M12 21v2M12 15v2" },
  { id: "river", label: "Sóng sông", icon: "M2 7c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 12c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 17c2-2 4-2 6 0s4 2 6 0 4-2 6 0" },
  { id: "street", label: "Phố đêm", icon: "M3 21h18M5 21V8l5-3v16M14 21V10h5v11" },
  { id: "lofi", label: "Lo-fi", icon: "M3 14v-2a9 9 0 0 1 18 0v2M3 14h3v6H3zM18 14h3v6h-3z" },
];

/** minutes; the custom input accepts BREAK_MIN–BREAK_MAX */
export const BREAK_PRESETS = [5, 10, 15];
export const BREAK_MIN = 1;
export const BREAK_MAX = 180;

export const REMIND_TIMES = ["06:30", "07:00", "08:00", "09:00"];
export const REMIND_BEFORE = [5, 15, 30];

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
    id: "account",
    label: "Tài khoản",
    icon: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
    desc: "Thông tin đăng nhập và dữ liệu của bạn.",
  },
];

/** Shown wherever a real backend would be needed. */
export const MESSAGES = {
  signOut: "Bản xem trước chưa có đăng nhập thật.",
  export: "Khi code thật, nút này sẽ tải về file nexus-data.json.",
  cleared: "Đã xóa dữ liệu mẫu.",
  breakRange: `Nhập thời gian nghỉ từ ${BREAK_MIN} đến ${BREAK_MAX} phút.`,
  scenicHint: "Rê chuột sang mép trái, nhấn Esc hoặc chạm màn hình để hiện lại",
} as const;

/** Sample profile until real sign-in exists. */
export const PROFILE = { name: "Luke", initial: "L", provider: "Đăng nhập bằng Google" } as const;

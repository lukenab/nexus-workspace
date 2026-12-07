
/** The groups of the bell in the top bar. Each can be switched off in Cài đặt → Thông báo. */
export const NOTICE_GROUPS = [
  { id: "tasks", label: "Việc", desc: "Việc quá hạn, đến hạn hôm nay và việc sắp đến giờ.", icon: "M8 3v3M16 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM9 14l2 2 4-4" },
  { id: "streak", label: "Chuỗi lửa", desc: "Chuỗi sắp đứt, chuỗi bị gián đoạn và các mốc 7, 30, 100 ngày.", icon: "M12 3c1 3 4 4.5 4 8.5a4 4 0 11-8 0c0-1.7.7-2.8 1.5-3.8.3 1.2 1 1.8 1.7 2C11.2 8 11 5.5 12 3z" },
  { id: "habits", label: "Thói quen", desc: "Nhắc những thói quen chưa làm trong ngày.", icon: "M5 12l5 5 9-10" },
  { id: "learn", label: "Học tập", desc: "Số thẻ đến hạn ôn.", icon: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13" },
  { id: "focus", label: "Tập trung", desc: "Khi bạn đạt mục tiêu tập trung của ngày.", icon: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2" },
  { id: "summary", label: "Tổng kết", desc: "Tổng kết hôm qua và tổng kết tuần, kèm đường dẫn sang trang Nhìn lại.", icon: "M3 3v18h18M18 17V9M13 17V5M8 17v-3" },
  { id: "system", label: "Hệ thống", desc: "Thay đổi chưa lưu lên máy chủ, email Gmail đang chờ và dung lượng tài liệu sắp đầy.", icon: "M12 9v4M12 17h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" },
] as const;

export type NoticeGroup = (typeof NOTICE_GROUPS)[number]["id"];

/** A notice is "Cần xử lý" (something to do, and it turns the dot on) or "Thông tin". */
export type NoticeTier = "action" | "info";

export const NOTICE_COPY = {
  button: "Thông báo",
  title: "Thông báo",
  today: "Hôm nay",
  actionHeading: "Cần xử lý",
  infoHeading: "Thông tin",
  empty: "Không có thông báo nào.",
  markAll: "Đánh dấu đã đọc",
  settings: "Cài đặt thông báo",
  review: "Xem nhìn lại",
  /** The buttons under a reminder of a task. */
  taskDone: "Xong",
  snooze: (minutes: number) => `Nhắc lại sau ${minutes} phút`,
  snoozed: (at: string) => `Sẽ nhắc lại lúc ${at}.`,
  taskTicked: "Đã đánh dấu xong.",
} as const;

/** After these hours of the day the reminders that depend on the day running out start. */
export const NOTICE_HABITS_FROM_HOUR = 19;
export const NOTICE_STREAK_RISK_FROM_HOUR = 20;
/** The "Tổng kết tuần" is offered from this hour on Sunday and until noon on Monday. */
export const NOTICE_WEEK_FROM_HOUR = 18;
/** Streak lengths that get a notice. */
export const NOTICE_MILESTONES = [7, 30, 100, 365] as const;
/** Documents: warn from this share of the quota (200 MB). */
export const NOTICE_STORAGE_WARN = 0.8;
export const NOTICE_STORAGE_QUOTA_BYTES = 200 * 1024 * 1024;
/** How long a "read" mark is kept. */
export const NOTICE_READ_KEEP_MS = 3 * 86_400_000;

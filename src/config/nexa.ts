/** Nexa: the assistant of the top bar that sums up the day. Its name, and the numbers behind its score. */
export const NEXA_NAME = "Nexa";
export const NEXA_TAGLINE = "hoa tiêu của ngày học";
/** Four-point sparkle (24px icon path). */
export const NEXA_ICON = "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z";

/** Minutes of focus that count as a full "Tập trung" part of the day (a person will be able to change it). */
export const NEXA_FOCUS_GOAL_MIN = 120;

/** How much each part weighs in the score of the day. A part with nothing to measure today is left out and the others share its weight. */
export const NEXA_WEIGHTS = { tasks: 40, habits: 20, learn: 20, focus: 20 } as const;

/** The score bands, from the lowest score that belongs to each. */
export const NEXA_BANDS = [
  { id: "great", min: 80, label: "Xuất sắc" },
  { id: "good", min: 60, label: "Tốt" },
  { id: "ok", min: 35, label: "Khá ổn" },
  { id: "start", min: 0, label: "Mới bắt đầu" },
] as const;

/** Before this hour it is "sáng" (the plan of the day), before the next "chiều" (a check in the middle), after it "tối" (the wrap-up). */
export const NEXA_MORNING_UNTIL = 11;
export const NEXA_AFTERNOON_UNTIL = 18;

export const NEXA_COPY = {
  button: "Nexa tổng kết hôm nay",
  title: "Nexa",
  subtitle: { morning: "Kế hoạch hôm nay", afternoon: "Giữa ngày", evening: "Tổng kết hôm nay" },
  partLabels: { tasks: "Việc", habits: "Thói quen", learn: "Ôn tập", focus: "Tập trung" },
  scoreLabel: "Điểm ngày",
  noScore: "Chưa có điểm",
  nextHeading: "Nên làm tiếp",
  doneHeading: "Đã xong hôm nay",
  empty: "Hôm nay chưa có gì để tổng kết. Thêm một việc, một thói quen hoặc bắt đầu một phiên tập trung nhé.",
  howItWorks: "Nexa tính từ dữ liệu của bạn ngay trên máy này, không gửi đi đâu.",
} as const;

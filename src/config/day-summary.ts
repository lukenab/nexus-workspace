/** The sum-up of the day (the "Hôm nay" card in the notifications panel and the Nhìn lại page): the numbers behind its score and its wording. */

/** Minutes of focus that count as a full "Tập trung" part of the day (a person will be able to change it). */
export const DAY_FOCUS_GOAL_MIN = 120;

/** How much each part weighs in the score of the day. A part with nothing to measure today is left out and the others share its weight. */
export const DAY_WEIGHTS = { tasks: 40, habits: 20, learn: 20, focus: 20 } as const;

/** The score bands, from the lowest score that belongs to each. */
export const DAY_BANDS = [
  { id: "great", min: 80, label: "Xuất sắc" },
  { id: "good", min: 60, label: "Tốt" },
  { id: "ok", min: 35, label: "Khá ổn" },
  { id: "start", min: 0, label: "Mới bắt đầu" },
] as const;

/** Before this hour it is "sáng" (the plan of the day), before the next "chiều" (a check in the middle), after it "tối" (the wrap-up). */
export const DAY_MORNING_UNTIL = 11;
export const DAY_AFTERNOON_UNTIL = 18;

export const DAY_COPY = {
  subtitle: { morning: "Kế hoạch hôm nay", afternoon: "Giữa ngày", evening: "Tổng kết hôm nay" },
  partLabels: { tasks: "Việc", habits: "Thói quen", learn: "Ôn tập", focus: "Tập trung" },
  scoreLabel: "Điểm ngày",
  noScore: "Chưa có điểm",
  nextHeading: "Nên làm tiếp",
  doneHeading: "Đã xong hôm nay",
  empty: "Hôm nay chưa có gì để tổng kết. Thêm một việc, một thói quen hoặc bắt đầu một phiên tập trung nhé.",
} as const;

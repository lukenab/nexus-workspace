/**
 * Date formatters for live text. Each function must stay self-contained
 * (no outer references): its source is also inlined into a boot script so
 * server-rendered text is corrected to the visitor's clock before paint.
 */

/** "Thứ Ba, 24 tháng 11, 2026" */
export function formatLongDate(d: Date): string {
  const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  return days[d.getDay()] + ", " + d.getDate() + " tháng " + (d.getMonth() + 1) + ", " + d.getFullYear();
}

/** "09:05" */
export function formatClock(d: Date): string {
  const p = function (x: number) {
    return (x < 10 ? "0" : "") + x;
  };
  return p(d.getHours()) + ":" + p(d.getMinutes());
}

/** "24" */
export function formatDayOfMonth(d: Date): string {
  return String(d.getDate());
}

export const DATE_FORMATS = {
  longDate: formatLongDate,
  clock: formatClock,
  day: formatDayOfMonth,
} as const;

export type DateFormat = keyof typeof DATE_FORMATS;

/** "04:59" for a countdown in seconds. */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const pad = (x: number) => String(x).padStart(2, "0");
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

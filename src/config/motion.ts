import type { MotionLevel } from "@/types/nexus";

export const LEVEL_LABELS = ["Tĩnh", "Rất nhẹ", "Nhẹ", "Vừa", "Sống động"] as const;
export const LEVEL_DESCRIPTIONS = [
  "Cảnh đứng yên hoàn toàn.",
  "Mây trôi, sao lấp lánh khi trời tối.",
  "Thêm mặt sông gợn sóng và du thuyền bập bềnh.",
  "Thêm ghe chèo qua sông.",
  "Thêm xe máy và bảng LED chạy chữ khi trời tối.",
] as const;

/** Highest level work pages may use while "Giảm chuyển động khi làm việc" is on. */
export const CALM_MAX_LEVEL: MotionLevel = 2;

/**
 * Relax always uses `level`; other pages use min(level, 2) when `calmAtWork` is on.
 * A running Pomodoro focus phase stills the scene (0) on every page.
 */
export const effectiveLevel = (level: MotionLevel, isRelax: boolean, calmAtWork: boolean, focusing = false): MotionLevel =>
  focusing ? 0 : isRelax || !calmAtWork ? level : (Math.min(level, CALM_MAX_LEVEL) as MotionLevel);

export const toMotionLevel = (n: number): MotionLevel =>
  Math.max(0, Math.min(4, Math.round(n))) as MotionLevel;

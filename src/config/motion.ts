import type { MotionLevel, SceneName } from "@/types/nexus";

export const LEVEL_LABELS = ["Tĩnh", "Rất nhẹ", "Nhẹ", "Vừa", "Sống động"] as const;
/** What each level of motion adds, in words, for each scene (the levels are the classes `.nx-lv0`–`.nx-lv4` that <SceneLayer /> sets; each scene's stylesheet decides what they move). */
export const LEVEL_DESCRIPTIONS: Record<SceneName, readonly [string, string, string, string, string]> = {
  saigon: [
    "Cảnh đứng yên hoàn toàn.",
    "Mây trôi, sao lấp lánh khi trời tối.",
    "Thêm mặt sông gợn sóng và du thuyền bập bềnh.",
    "Thêm ghe chèo qua sông.",
    "Thêm xe máy và bảng LED chạy chữ khi trời tối.",
  ],
  "saigon-tidy": [
    "Cảnh đứng yên hoàn toàn.",
    "Mặt sông gợn sóng, mây trôi, sương, sao lấp lánh khi trời tối.",
    "Thêm du thuyền bập bềnh tại chỗ và cờ bay, thuyền không di chuyển.",
    "Thêm du thuyền chạy có vệt nước, buýt sông trôi rất chậm, người đi dạo và chữ LED chạy trên tòa IFC.",
    "Toàn bộ chuyển động của cảnh: du thuyền có vệt nước, buýt sông, người đi dạo và chữ LED chạy trên tòa IFC.",
  ],
  hoguom: [
    "Cảnh đứng yên hoàn toàn.",
    "Mây trôi, sương, mặt hồ gợn sóng, sao lấp lánh khi trời tối.",
    "Thêm cây đu đưa nhẹ và lá cờ bay.",
    "Thêm thuyền rồng có người chèo, cò bay, người đi bộ và xe đạp.",
    "Thêm lá rơi.",
  ],
};

/** Highest level work pages may use while "Giảm chuyển động khi làm việc" is on. */
export const CALM_MAX_LEVEL: MotionLevel = 2;

/**
 * Relax always uses `level`; other pages use min(level, 2) when `calmAtWork` is on.
 * Pomodoro never changes it: the scene keeps moving during a focus phase.
 */
export const effectiveLevel = (level: MotionLevel, isRelax: boolean, calmAtWork: boolean): MotionLevel =>
  isRelax || !calmAtWork ? level : (Math.min(level, CALM_MAX_LEVEL) as MotionLevel);

export const toMotionLevel = (n: number): MotionLevel =>
  Math.max(0, Math.min(4, Math.round(n))) as MotionLevel;

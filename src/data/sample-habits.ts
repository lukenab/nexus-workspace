import { HABIT_COLORS, SEED_HISTORY_DAYS } from "@/config/habits";
import { applies } from "@/lib/habits";
import { addDays } from "@/lib/streak";
import type { Habit } from "@/types/habits";

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const DEMO: Omit<Habit, "log">[] = [
  { id: "h1", name: "Tiếng Anh 30 phút", color: HABIT_COLORS[0], days: EVERY_DAY, target: 0, unit: "" },
  { id: "h2", name: "Đọc sách", color: HABIT_COLORS[1], days: [0, 2, 4, 6], target: 0, unit: "" },
  { id: "h3", name: "Ngủ trước 23:30", color: HABIT_COLORS[2], days: EVERY_DAY, target: 0, unit: "" },
  { id: "h4", name: "Uống đủ nước", color: HABIT_COLORS[3], days: EVERY_DAY, target: 8, unit: "ly" },
];

/** Four demo habits, each finished on every scheduled day of the last SEED_HISTORY_DAYS days (today left open). */
export function seedHabits(todayKey: string): Habit[] {
  return DEMO.map((h) => {
    const log: Habit["log"] = {};
    for (let i = 1; i <= SEED_HISTORY_DAYS; i++) {
      const key = addDays(todayKey, -i);
      if (applies({ ...h, log }, key)) log[key] = h.target > 0 ? h.target : 1;
    }
    return { ...h, log };
  });
}

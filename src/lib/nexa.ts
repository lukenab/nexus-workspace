import { NEXA_AFTERNOON_UNTIL, NEXA_BANDS, NEXA_MORNING_UNTIL, NEXA_WEIGHTS } from "@/config/nexa";
import { groupTodayTasks } from "@/lib/today";
import type { PlanTask } from "@/types/nexus";

/**
 * Nexa sums up the day from the numbers the app already has. Everything here is arithmetic and fixed wording: no model is asked (the
 * score has to be explainable and the same numbers must always give the same words). A part with nothing to measure today (no habit
 * is scheduled, no cards are due, the timer was not used) is left out and the other parts share its weight.
 */

export type NexaMode = "morning" | "afternoon" | "evening";
export type NexaBand = "great" | "good" | "ok" | "start";
export type NexaPartId = "tasks" | "habits" | "learn" | "focus";

export type NexaInput = {
  now: Date;
  /** The tasks in use (not put away, not deleted). */
  tasks: PlanTask[];
  /** The tasks and habits finished today, as the streak keeps them (`habit:<id>` for a habit). */
  doneTodayIds: string[];
  habits: { done: number; total: number };
  /** Cards answered today, how many were remembered right, and how many are still due. */
  review: { n: number; right: number; dueLeft: number };
  focusMinutes: number;
  /** The Pomodoro timer was used (so "no minutes" is a real zero, not "not tried"). */
  focusUsed: boolean;
  focusGoal: number;
  streak: number;
};

export type NexaPart = {
  id: NexaPartId;
  /** 0 to 1; null = nothing to measure today. */
  value: number | null;
  /** What the number is made of, in words ("3/4 việc"). */
  detail: string;
};

export type NexaSummary = {
  mode: NexaMode;
  /** 0 to 100; null when there is nothing to score yet (an empty day, or a morning with no progress). */
  score: number | null;
  band: NexaBand | null;
  parts: NexaPart[];
  headline: string;
  /** One line each for the tasks, habits, cards, focus and streak that have something to say, then one for what to do next. */
  lines: string[];
  /** Up to three open tasks to do next: the overdue ones first, then today's, by deadline. */
  next: PlanTask[];
  /** Titles of up to three tasks finished today. */
  doneTitles: string[];
  doneCount: number;
  /** Nothing at all to show: no task, habit, card or focus today. */
  empty: boolean;
};

export const nexaMode = (now: Date): NexaMode => (now.getHours() < NEXA_MORNING_UNTIL ? "morning" : now.getHours() < NEXA_AFTERNOON_UNTIL ? "afternoon" : "evening");

/** "45 phút", "1 giờ", "1 giờ 25 phút". */
export function durationText(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} phút`;
  const rest = m % 60;
  return rest ? `${Math.floor(m / 60)} giờ ${rest} phút` : `${Math.floor(m / 60)} giờ`;
}

const bandOf = (score: number): NexaBand => NEXA_BANDS.find((b) => score >= b.min)!.id;

/** A few ways to say the same thing, so the words do not repeat every day: one is picked from the date, so the same day always reads the same. */
const pick = <T,>(options: readonly T[], now: Date): T => options[(now.getDate() + now.getMonth()) % options.length];

const HEADLINES: Record<NexaMode, Record<NexaBand | "none", readonly string[]>> = {
  morning: {
    none: ["Chào buổi sáng! Hôm nay bắt đầu từ đâu nhỉ?", "Một ngày mới, từng việc một nhé.", "Sáng nay bạn muốn làm gì trước?"],
    start: ["Bạn đã bắt đầu rồi, cứ giữ nhịp này.", "Khởi động ổn đấy, tiếp tục nào."],
    ok: ["Khởi đầu khá ổn!", "Buổi sáng có tiến triển rồi đấy."],
    good: ["Một buổi sáng hiệu quả!", "Bạn đang đi rất tốt."],
    great: ["Buổi sáng tuyệt vời!", "Bạn đã làm được nhiều hơn cả kế hoạch."],
  },
  afternoon: {
    none: ["Giữa ngày rồi, bắt đầu một việc nhỏ nhé.", "Còn cả buổi chiều, chưa muộn đâu."],
    start: ["Chiều nay còn nhiều thời gian để bù lại.", "Mới bắt đầu thôi, chọn một việc dễ để lấy đà."],
    ok: ["Nửa ngày khá ổn, cố thêm chút nữa.", "Bạn đang giữ được nhịp."],
    good: ["Giữa ngày mà đã tốt thế này!", "Nhịp làm việc rất đều."],
    great: ["Xuất sắc! Giữa ngày mà gần xong hết rồi.", "Bạn đang bứt tốc."],
  },
  evening: {
    none: ["Hôm nay yên ắng. Mai bắt đầu lại nhé.", "Một ngày nghỉ cũng không sao."],
    start: ["Hôm nay chưa được nhiều, mai làm lại nhé.", "Ngày chưa như ý, nhưng bạn vẫn còn mai."],
    ok: ["Một ngày ổn. Còn vài việc để mai.", "Hôm nay khá ổn, nghỉ ngơi thôi."],
    good: ["Một ngày tốt!", "Hôm nay bạn làm tốt lắm."],
    great: ["Một ngày xuất sắc!", "Hôm nay bạn làm được rất nhiều, nghỉ ngơi xứng đáng."],
  },
};

export function buildNexaSummary(input: NexaInput): NexaSummary {
  const { now, tasks } = input;
  const mode = nexaMode(now);

  /* ---- tasks ---- */
  const finishedToday = new Set(input.doneTodayIds.filter((id) => !id.startsWith("habit:")));
  const done = tasks.filter((t) => t.status === "done" && finishedToday.has(t.id));
  const groups = groupTodayTasks(tasks, now);
  const open = [...groups.over, ...groups.today.filter((t) => t.status !== "done")];
  const left = open.length;
  const overdue = groups.over.length;
  const workload = done.length + left;
  const tasksValue = workload > 0 ? done.length / workload : null;

  /* ---- habits ---- */
  const habitsValue = input.habits.total > 0 ? input.habits.done / input.habits.total : null;

  /* ---- cards ---- */
  const { n, right, dueLeft } = input.review;
  const accuracy = n > 0 ? right / n : 0;
  const learnValue = n > 0 ? 0.5 * accuracy + 0.5 * (n / (n + dueLeft)) : dueLeft > 0 ? 0 : null;

  /* ---- focus ---- */
  const focusValue = input.focusUsed || input.focusMinutes > 0 ? Math.min(1, input.focusMinutes / input.focusGoal) : null;

  const parts: NexaPart[] = [
    { id: "tasks", value: tasksValue, detail: workload > 0 ? `${done.length}/${workload} việc` : "Chưa có việc đến hạn" },
    { id: "habits", value: habitsValue, detail: input.habits.total > 0 ? `${input.habits.done}/${input.habits.total} thói quen` : "Hôm nay không có thói quen" },
    {
      id: "learn",
      value: learnValue,
      detail: n > 0 ? `${n} thẻ · nhớ đúng ${Math.round(accuracy * 100)}%` : dueLeft > 0 ? `${dueLeft} thẻ đến hạn` : "Không có thẻ đến hạn",
    },
    { id: "focus", value: focusValue, detail: focusValue === null ? "Chưa dùng đồng hồ tập trung" : `${durationText(input.focusMinutes)} / ${durationText(input.focusGoal)}` },
  ];

  const measured = parts.filter((p) => p.value !== null);
  const weight = measured.reduce((sum, p) => sum + NEXA_WEIGHTS[p.id], 0);
  const raw = weight > 0 ? Math.round((measured.reduce((sum, p) => sum + NEXA_WEIGHTS[p.id] * (p.value as number), 0) / weight) * 100) : null;
  const progress = measured.some((p) => (p.value as number) > 0);
  // In the morning with nothing done yet a score would only say "0": show the plan instead.
  const score = raw === null || (mode === "morning" && !progress) ? null : raw;
  const band = score === null ? null : bandOf(score);

  const empty = workload === 0 && input.habits.total === 0 && n === 0 && dueLeft === 0 && input.focusMinutes === 0 && !input.focusUsed;

  /* ---- words ---- */
  const lines: string[] = [];
  if (done.length > 0) lines.push(`Đã xong ${done.length} việc${left > 0 ? `, còn ${left} việc đến hạn${overdue > 0 ? ` (${overdue} quá hạn)` : ""}` : ", không còn việc nào đến hạn"}.`);
  else if (left > 0) lines.push(`Có ${left} việc đến hạn${overdue > 0 ? `, trong đó ${overdue} quá hạn` : ""}, chưa xong việc nào.`);
  if (input.habits.total > 0) lines.push(`Thói quen: ${input.habits.done}/${input.habits.total}${input.habits.done === input.habits.total ? ", đã đủ cả" : ""}.`);
  if (n > 0) lines.push(`Ôn ${n} thẻ, nhớ đúng ${Math.round(accuracy * 100)}%${dueLeft > 0 ? `, còn ${dueLeft} thẻ đến hạn` : ""}.`);
  else if (dueLeft > 0) lines.push(`Có ${dueLeft} thẻ đến hạn ôn.`);
  if (input.focusMinutes > 0) lines.push(`Đã tập trung ${durationText(input.focusMinutes)}${input.focusMinutes >= input.focusGoal ? ", đạt mục tiêu" : ` trên mục tiêu ${durationText(input.focusGoal)}`}.`);
  if (input.streak > 0) lines.push(`Chuỗi lửa: ${input.streak} ngày.`);

  const first = open[0];
  if (mode === "morning") {
    lines.push(first ? `Nên làm trước: “${first.title || "Việc chưa đặt tên"}”.` : "Hôm nay chưa có việc đến hạn: dành chút thời gian ôn thẻ hoặc tập trung 25 phút.");
  } else if (mode === "afternoon") {
    lines.push(first ? `Còn ${left} việc, thử bắt đầu với “${first.title || "Việc chưa đặt tên"}”.` : "Các việc đến hạn đã xong. Còn thời gian thì ôn vài thẻ.");
  } else {
    lines.push(left > 0 ? `Còn ${left} việc chưa xong: xem việc nào nên dời sang mai.` : score !== null && score >= 60 ? "Không còn việc nào đến hạn. Nghỉ ngơi thôi!" : "Mai bắt đầu lại, mỗi ngày một chút.");
  }

  return {
    mode,
    score,
    band,
    parts,
    headline: pick(HEADLINES[mode][band ?? "none"], now),
    lines,
    next: open.slice(0, 3),
    doneTitles: done.slice(0, 3).map((t) => t.title || "Việc chưa đặt tên"),
    doneCount: done.length,
    empty,
  };
}


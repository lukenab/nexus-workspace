import {
  NOTICE_GROUPS,
  NOTICE_HABITS_FROM_HOUR,
  NOTICE_MILESTONES,
  NOTICE_SOON_MINUTES,
  NOTICE_STORAGE_QUOTA_BYTES,
  NOTICE_STORAGE_WARN,
  NOTICE_STREAK_RISK_FROM_HOUR,
  NOTICE_WEEK_FROM_HOUR,
  type NoticeGroup,
  type NoticeTier,
} from "@/config/notifications";
import { durationText } from "@/lib/review";
import { toYmd } from "@/lib/plan-date";
import type { PlanTask } from "@/types/nexus";

/**
 * What the bell shows. Notices are not stored: they are worked out from the data the app already has each time it changes, and each one
 * has an id made of what it is about and the day (or the number), so a "read" mark kept in the browser follows it, and a new day or
 * a changed number is a new notice. Pure: the clock and the data come in.
 */

export type Notice = {
  id: string;
  group: NoticeGroup;
  tier: NoticeTier;
  title: string;
  body?: string;
  /** Where it takes you. */
  href?: string;
  /** Or what it does instead of going anywhere. */
  act?: "restoreStreak";
};

export type NoticeInput = {
  now: Date;
  /** The habit day of `now` (Asia/Saigon, from 04:00). */
  today: string;
  /** Tasks in use. */
  tasks: PlanTask[];
  streak: { count: number; lastCountedDay: string | null; pending: boolean; restoresLeft: number };
  habits: { done: number; total: number };
  dueCards: number;
  focusMinutes: number;
  focusGoal: number;
  /** Ready-made sentences from the Nhìn lại numbers: null = nothing to say. */
  summaries: { yesterday: string | null; yesterdayKey: string; week: { key: string; from: string; sentence: string; ofLastWeek: boolean } | null };
  system: { unsynced: boolean; gmailWaiting: number; storageBytes: number };
};

const GROUP_ORDER = NOTICE_GROUPS.map((g) => g.id);

const plural = (n: number, noun: string) => `${n} ${noun}`;

/** Open tasks due in the next hour (today, with a time): the soonest first. */
function dueSoon(tasks: PlanTask[], now: Date): PlanTask[] {
  const today = toYmd(now);
  const limit = now.getTime() + NOTICE_SOON_MINUTES * 60_000;
  return tasks
    .filter((t) => t.status !== "done" && t.date === today && t.time !== "")
    .filter((t) => {
      const at = new Date(`${t.date}T${t.time}`).getTime();
      return at >= now.getTime() && at <= limit;
    })
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function buildNotices(input: NoticeInput): Notice[] {
  const { now, today, tasks, streak, habits } = input;
  const hour = now.getHours();
  const out: Notice[] = [];
  const add = (n: Notice) => out.push(n);

  /* ---- Việc ---- */
  const ymd = toYmd(now);
  const overdue = tasks.filter((t) => t.status !== "done" && t.date !== "" && t.date < ymd);
  const dueToday = tasks.filter((t) => t.status !== "done" && t.date === ymd);
  if (overdue.length > 0) {
    const first = overdue.slice().sort((a, b) => (a.date < b.date ? -1 : 1))[0];
    add({ id: `overdue:${today}`, group: "tasks", tier: "action", title: `${plural(overdue.length, "việc")} quá hạn`, body: `Cũ nhất: “${first.title || "Việc chưa đặt tên"}”.`, href: "/plan" });
  }
  if (dueToday.length > 0) add({ id: `due-today:${today}`, group: "tasks", tier: "action", title: `${plural(dueToday.length, "việc")} đến hạn hôm nay`, href: "/today" });
  for (const t of dueSoon(tasks, now).slice(0, 3)) {
    add({ id: `soon:${t.id}:${today}`, group: "tasks", tier: "action", title: `“${t.title || "Việc chưa đặt tên"}” đến hạn lúc ${t.time}`, href: `/plan?task=${encodeURIComponent(t.id)}` });
  }

  /* ---- Chuỗi lửa ---- */
  if (streak.pending) {
    add({
      id: `streak-break:${today}`,
      group: "streak",
      tier: "action",
      title: "Chuỗi lửa bị gián đoạn",
      body: streak.restoresLeft > 0 ? "Bạn còn lượt khôi phục trong tháng này." : "Bạn không còn lượt khôi phục trong tháng này.",
      act: streak.restoresLeft > 0 ? "restoreStreak" : undefined,
      href: streak.restoresLeft > 0 ? undefined : "/today",
    });
  } else if (streak.count > 0 && streak.lastCountedDay !== today && hour >= NOTICE_STREAK_RISK_FROM_HOUR) {
    add({ id: `streak-risk:${today}`, group: "streak", tier: "action", title: `Chuỗi ${streak.count} ngày sắp đứt`, body: "Hôm nay bạn chưa xong việc nào. Xong một việc để giữ chuỗi.", href: "/today" });
  }
  if (streak.lastCountedDay === today && (NOTICE_MILESTONES as readonly number[]).includes(streak.count)) {
    add({ id: `streak-milestone:${streak.count}`, group: "streak", tier: "info", title: `Chuỗi lửa đạt ${streak.count} ngày`, body: "Giữ nhịp này nhé." });
  }

  /* ---- Thói quen ---- */
  if (habits.total > habits.done && hour >= NOTICE_HABITS_FROM_HOUR) {
    const left = habits.total - habits.done;
    add({ id: `habits-left:${today}`, group: "habits", tier: "action", title: `Còn ${plural(left, "thói quen")} chưa làm hôm nay`, href: "/habit" });
  }

  /* ---- Học tập ---- */
  if (input.dueCards > 0) add({ id: `cards-due:${today}`, group: "learn", tier: "action", title: `${plural(input.dueCards, "thẻ")} đến hạn ôn`, href: "/learn" });

  /* ---- Tập trung ---- */
  if (input.focusMinutes >= input.focusGoal) {
    add({ id: `focus-goal:${today}`, group: "focus", tier: "info", title: "Đạt mục tiêu tập trung hôm nay", body: `Bạn đã tập trung ${durationText(input.focusMinutes)}.` });
  }

  /* ---- Tổng kết ---- */
  if (input.summaries.yesterday) {
    add({ id: `yesterday:${today}`, group: "summary", tier: "info", title: "Tổng kết hôm qua", body: input.summaries.yesterday, href: `/review?range=day&at=${input.summaries.yesterdayKey}` });
  }
  const week = input.summaries.week;
  if (week && (now.getDay() === 0 ? hour >= NOTICE_WEEK_FROM_HOUR : now.getDay() === 1 && hour < 12)) {
    add({ id: `week:${week.key}`, group: "summary", tier: "info", title: week.ofLastWeek ? "Tổng kết tuần trước" : "Tổng kết tuần này", body: week.sentence, href: `/review?range=week&at=${week.from}` });
  }

  /* ---- Hệ thống ---- */
  if (input.system.unsynced) add({ id: `unsynced:${today}`, group: "system", tier: "action", title: "Có thay đổi chưa lưu lên máy chủ", body: "Nexus sẽ tự thử lại khi kết nối được." });
  if (input.system.gmailWaiting > 0) add({ id: `gmail:${today}:${input.system.gmailWaiting}`, group: "system", tier: "info", title: `${plural(input.system.gmailWaiting, "email")} đang chờ vào Hộp thư`, href: "/note" });
  if (input.system.storageBytes >= NOTICE_STORAGE_QUOTA_BYTES * NOTICE_STORAGE_WARN) {
    const pct = Math.min(100, Math.floor((input.system.storageBytes / NOTICE_STORAGE_QUOTA_BYTES) * 100));
    add({ id: `storage:${Math.floor(pct / 5) * 5}`, group: "system", tier: "action", title: `Tài liệu đã dùng ${pct}% dung lượng`, body: "Xóa bớt tài liệu cũ trong Học tập để có chỗ cho tài liệu mới.", href: "/learn" });
  }

  return out.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
}

/** Drops the groups the person switched off. */
export const visibleNotices = (all: Notice[], off: readonly NoticeGroup[]): Notice[] => all.filter((n) => !off.includes(n.group));

/** Unread notices that need doing something: what turns the dot on. */
export const unreadActions = (notices: Notice[], read: Record<string, number>): number => notices.filter((n) => n.tier === "action" && !(n.id in read)).length;
export const unreadAll = (notices: Notice[], read: Record<string, number>): number => notices.filter((n) => !(n.id in read)).length;

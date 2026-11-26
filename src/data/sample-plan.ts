import { toYmd } from "@/lib/plan-date";
import type { PlanTask } from "@/types/nexus";

type SamplePlanTask = Omit<PlanTask, "date" | "star"> & { dayOffset: number; star?: boolean };

/** dayOffset is relative to today, so sample data always looks current. */
export const SAMPLE_PLAN: SamplePlanTask[] = [
  { id: "p1", title: "Hoàn thiện API", subjectId: null, status: "doing", prio: "high", star: true, dayOffset: 0, time: "16:00", note: "Check PR • Hoàn thiện API • Tách backlog", subs: [{ t: "Check PR", done: true }, { t: "Hoàn thiện API", done: false }, { t: "Tách backlog", done: false }], links: ["n2"] },
  { id: "p2", title: "Nộp CP3", subjectId: null, status: "todo", prio: "high", dayOffset: -2, time: "23:59", note: "Chapter 2 (từ 2.4 đến 2.5)", subs: [], links: [] },
  { id: "p3", title: "Giải đề PE", subjectId: null, status: "doing", prio: "mid", dayOffset: 1, time: "19:30", note: "Đã làm PE, chưa tìm hiểu Firebase", subs: [], links: ["n3"] },
  { id: "p4", title: "Thi thử", subjectId: null, status: "todo", prio: "high", dayOffset: 2, time: "08:00", note: "", subs: [], links: [] },
  { id: "p5", title: "Làm assignment 5", subjectId: null, status: "todo", prio: "high", dayOffset: 3, time: "23:00", note: "Assignment lấy điểm bonus", subs: [], links: [] },
  { id: "p6", title: "Hoàn thành MVP, soạn slide", subjectId: null, status: "doing", prio: "high", star: true, dayOffset: 4, time: "17:00", note: "Soạn slide và kịch bản demo", subs: [{ t: "Slide", done: false }, { t: "Kịch bản demo", done: false }], links: ["n6"] },
  { id: "p7", title: "Báo cáo Design Pattern", subjectId: null, status: "done", prio: "mid", dayOffset: -3, time: "10:00", note: "Ứng dụng liên quan tới repository, strategy", subs: [], links: ["n1"] },
  { id: "p8", title: "Review assignment 3", subjectId: null, status: "done", prio: "high", dayOffset: -4, time: "21:00", note: "Làm lại assignment 3 và học cách connect", subs: [], links: [] },
  { id: "p9", title: "Đọc 20 trang sách", subjectId: null, status: "done", prio: "mid", dayOffset: 0, time: "07:30", note: "Mỗi sáng trước giờ học", subs: [], links: [] },
  { id: "p10", title: "IELTS Listening 30 phút", subjectId: null, status: "todo", prio: "mid", dayOffset: 0, time: "20:00", note: "Cambridge 18, Test 2", subs: [], links: ["n5"] },
  { id: "p11", title: "Cập nhật website Gia Sư Nhà Mình", subjectId: null, status: "todo", prio: "mid", dayOffset: 1, time: "21:00", note: "Bàn lại tagline, nội dung landing", subs: [], links: [] },
  { id: "p12", title: "Đi chợ cuối tuần", subjectId: null, status: "todo", prio: "low", dayOffset: 5, time: "09:00", note: "", subs: [], links: [] },
];

/** Materializes sample tasks relative to `today` (client-side only). */
export function buildSamplePlan(today: Date): PlanTask[] {
  return SAMPLE_PLAN.map(({ dayOffset, ...t }) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset);
    return { ...t, star: t.star ?? false, date: toYmd(d), subs: t.subs.map((s) => ({ ...s })), links: [...t.links] };
  });
}

import type { Habit, Task } from "@/types/nexus";

export const SAMPLE_TASKS: Task[] = [
  { id: "a", g: "over", when: "22/11 · 18:00", title: "Viết wireframe 5 màn hình", tag: "Thiết kế", done: false, star: false },
  { id: "b", g: "over", when: "23/11 · 20:00", title: "Tạo repo Nexus trên GitHub", tag: "Dự án", done: false, star: false },
  { id: "c", g: "today", when: "07:30", title: "Tập Push day: ngực, vai, tay sau", tag: "Gym", done: false, star: false },
  { id: "d", g: "today", when: "09:00", title: "Dựng appshell Nexus bằng Next.js", tag: "Dự án", done: false, star: true },
  { id: "e", g: "today", when: "14:00", title: "IELTS Listening: 30 phút", tag: "Tiếng Anh", done: true, star: false },
  { id: "f", g: "today", when: "21:00", title: "Ghi lại thói quen trong ngày", tag: "Thói quen", done: false, star: false },
  { id: "g", g: "soon", when: "25/11 · 10:00", title: "Deploy bản xem trước lên Vercel", tag: "Dự án", done: false, star: true },
  { id: "h", g: "soon", when: "27/11 · 19:30", title: "Ôn roadmap React: hooks nâng cao", tag: "Học tập", done: false, star: false },
];

export const SAMPLE_HABITS: Habit[] = [
  { name: "Tiếng Anh 30 phút", now: 5, max: 7 },
  { name: "Tập gym", now: 3, max: 4 },
  { name: "Ngủ trước 23:30", now: 4, max: 7 },
];

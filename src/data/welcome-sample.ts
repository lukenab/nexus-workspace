import { HABIT_COLORS } from "@/config/habits";
import type { NoteBlock } from "@/types/nexus";

/**
 * What a person finds the first time they sign in, so no screen is empty: a note that says where things are, three tasks, two habits, a
 * deck of flashcards and a deck of multiple choice. It is plain text in Vietnamese with nobody's name in it, and every title starts
 * with "Mẫu" where it can, so it is clear what is theirs and what is not. The page offers "Xóa dữ liệu mẫu" while any of it is in use
 * (db/repos/sample.ts keeps the list). Days are counted from `today`, 'YYYY-MM-DD'.
 */

export type WelcomeTask = { title: string; status: "todo" | "doing" | "done"; prio: "high" | "mid" | "low"; dayOffset: number; time: string; note: string; starred: boolean; subs: { text: string; done: boolean }[]; linksToNote: boolean };
export type WelcomeHabit = { name: string; color: string; days: number[]; target: number; unit: string };
export type WelcomeItem = { q: string; a?: string; opts?: string[]; ans?: number; ex?: string };
export type WelcomeDeck = { title: string; kind: "cards" | "quiz"; items: WelcomeItem[] };

export const WELCOME_NOTE: { title: string; blocks: NoteBlock[] } = {
  title: "Mẫu · Chào mừng đến với Nexus",
  blocks: [
    { k: "p", text: "Đây là dữ liệu mẫu để bạn xem Nexus hoạt động ra sao. Bạn có thể sửa thoải mái, hoặc bấm “Xóa dữ liệu mẫu” ở đầu trang khi muốn bắt đầu với trang trống." },
    { k: "h", text: "Bắt đầu nhanh" },
    {
      k: "check",
      items: [
        { t: "Thêm việc đầu tiên của bạn ở Kế hoạch", done: false },
        { t: "Tạo một thói quen ở Thói quen", done: false },
        { t: "Ôn bộ flashcard mẫu ở Học tập", done: false },
        { t: "Viết ghi chú của riêng bạn", done: false },
      ],
    },
    { k: "h", text: "Mỗi mục dùng để làm gì" },
    {
      k: "table",
      rows: [
        ["Mục", "Dùng để"],
        ["Kế hoạch", "Việc cần làm theo ngày, có việc con và ghi chú liên kết"],
        ["Ghi chú", "Viết nội dung, bảng, danh sách việc, mã"],
        ["Thói quen", "Đánh dấu mỗi ngày và giữ chuỗi ngày liên tiếp"],
        ["Học tập", "Flashcard và trắc nghiệm ôn theo lịch ngắt quãng"],
      ],
    },
    { k: "quote", text: "Làm ít mỗi ngày, đều đặn, hơn là làm nhiều rồi bỏ." },
  ],
};

export const WELCOME_TASKS: WelcomeTask[] = [
  {
    title: "Mẫu · Thêm việc đầu tiên của bạn",
    status: "doing",
    prio: "high",
    dayOffset: 0,
    time: "20:00",
    note: "Bấm “Thêm việc” để tạo một việc mới, đặt ngày giờ và độ ưu tiên.",
    starred: true,
    subs: [
      { text: "Đặt tên cho việc", done: true },
      { text: "Chọn ngày và giờ", done: false },
      { text: "Đánh dấu khi xong", done: false },
    ],
    linksToNote: true,
  },
  { title: "Mẫu · Ôn bộ flashcard", status: "todo", prio: "mid", dayOffset: 0, time: "21:00", note: "Mở Học tập và ôn bộ thẻ mẫu.", starred: false, subs: [], linksToNote: false },
  { title: "Mẫu · Lên kế hoạch cho tuần này", status: "todo", prio: "low", dayOffset: 1, time: "", note: "", starred: false, subs: [], linksToNote: false },
];

export const WELCOME_HABITS: WelcomeHabit[] = [
  { name: "Mẫu · Đọc sách 20 phút", color: HABIT_COLORS[0], days: [0, 1, 2, 3, 4, 5, 6], target: 0, unit: "" },
  { name: "Mẫu · Uống đủ nước", color: HABIT_COLORS[1], days: [0, 1, 2, 3, 4, 5, 6], target: 8, unit: "ly" },
];

export const WELCOME_DECKS: WelcomeDeck[] = [
  {
    title: "Mẫu · Từ vựng tiếng Anh",
    kind: "cards",
    items: [
      { q: "reluctant", a: "miễn cưỡng, không sẵn lòng" },
      { q: "consistent", a: "nhất quán, đều đặn" },
      { q: "prioritize", a: "ưu tiên" },
      { q: "deadline", a: "hạn chót" },
      { q: "achieve", a: "đạt được" },
      { q: "improve", a: "cải thiện" },
      { q: "schedule", a: "lịch trình, lên lịch" },
      { q: "focus", a: "tập trung" },
    ],
  },
  {
    title: "Mẫu · Trắc nghiệm kiến thức chung",
    kind: "quiz",
    items: [
      { q: "Thủ đô của Việt Nam là thành phố nào?", opts: ["Hà Nội", "Huế", "Đà Nẵng", "Hồ Chí Minh"], ans: 0, ex: "Hà Nội là thủ đô, còn Hồ Chí Minh là thành phố đông dân nhất." },
      { q: "Hành tinh nào gần Mặt Trời nhất?", opts: ["Sao Kim", "Sao Thủy", "Trái Đất", "Sao Hỏa"], ans: 1, ex: "Sao Thủy là hành tinh gần Mặt Trời nhất." },
      { q: "Nước sôi ở bao nhiêu độ C khi ở mực nước biển?", opts: ["90", "100", "110", "120"], ans: 1 },
      { q: "Một tuần có bao nhiêu ngày?", opts: ["5", "6", "7", "8"], ans: 2 },
      { q: "Khí nào cây xanh hấp thụ để quang hợp?", opts: ["Oxy", "Nitơ", "Cacbon đioxit", "Hiđro"], ans: 2, ex: "Cây hấp thụ CO₂ và thải ra oxy." },
    ],
  },
];

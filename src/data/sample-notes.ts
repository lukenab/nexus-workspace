import type { Note } from "@/types/nexus";

export const SAMPLE_NOTES: Note[] = [
  {
    id: "n1", cat: "swd", title: "Design Pattern trong dự án", edited: "3 ngày trước", pinned: true, draft: "",
    blocks: [
      { k: "p", text: "Ghi lại các pattern nhóm đã dùng và lý do chọn, để trình bày trong buổi báo cáo." },
      { k: "h", text: "Các pattern đã dùng" },
      { k: "check", items: [{ t: "Repository cho tầng truy cập dữ liệu", done: true }, { t: "Strategy cho phần tính điểm sprint", done: true }, { t: "Vẽ class diagram minh họa", done: false }] },
      { k: "code", text: "interface ScoreStrategy {\n  score(task: Task): number;\n}" },
      { k: "quote", text: "Chọn pattern vì vấn đề, không chọn vấn đề vì pattern." },
    ],
  },
  {
    id: "n2", cat: "meet", title: "Họp nhóm SWD392 tuần 12", edited: "Hôm qua", pinned: false, draft: "",
    blocks: [
      { k: "p", text: "Thống nhất chia lại backlog và review PR trước thứ Sáu." },
      { k: "check", items: [{ t: "Luke: hoàn thiện API task", done: false }, { t: "Cả nhóm: review PR dashboard", done: true }] },
    ],
  },
  {
    id: "n3", cat: "mma", title: "Firebase cơ bản", edited: "2 ngày trước", pinned: false, draft: "",
    blocks: [
      { k: "h", text: "Cần nắm" },
      { k: "p", text: "Authentication, Firestore, quy tắc bảo mật và cách gọi từ React Native." },
    ],
  },
  {
    id: "n4", cat: "idea", title: "Ý tưởng cho Nexus", edited: "Hôm nay", pinned: true, draft: "",
    blocks: [
      { k: "p", text: "Bảng việc dạng dòng như Notion, ghi chú theo mục, cảnh nền Sài Gòn có chế độ đêm." },
      { k: "check", items: [{ t: "Trang Kế hoạch dạng bảng", done: true }, { t: "Trang Ghi chú theo mục", done: true }, { t: "Quản lý dự án môn học", done: false }] },
    ],
  },
  { id: "n5", cat: "personal", title: "Từ vựng IELTS tuần 47", edited: "Hôm qua", pinned: false, draft: "", blocks: [{ k: "p", text: "reluctant, consistent, deadline-driven, prioritize." }] },
  { id: "n6", cat: "exe", title: "Tagline Gia Sư Nhà Mình", edited: "5 ngày trước", pinned: false, draft: "", blocks: [{ k: "p", text: "Ba phương án tagline để nhóm bình chọn trước buổi demo." }] },
  { id: "n7", cat: "inbox", title: "Xem lại bài giảng OAuth", edited: "Hôm nay", pinned: false, draft: "", blocks: [{ k: "p", text: "Xem lại phần refresh token trong bài giảng OAuth." }] },
];

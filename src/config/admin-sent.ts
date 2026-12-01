/** Words of the "Đã gửi" tab of the admin page: what the owner sent to other people (decks and notes) and what became of it. */
/** How many of the latest sends the tab asks for (the server allows 100). */
export const SENT_LIMIT = 100;

export const SENT_COPY = {
  tab: "Đã gửi",
  title: "Đã gửi cho người dùng",
  loading: "Đang tải…",
  loadError: "Chưa tải được danh sách đã gửi. Hãy thử lại.",
  empty: "Bạn chưa gửi gì cho ai. Dùng “Gửi cho người dùng” ở menu của một bộ thẻ hoặc ghi chú.",
  noMatch: "Không có mục nào khớp.",
  searchLabel: "Tìm trong những mục đã gửi",
  searchPlaceholder: "Tìm theo tên người nhận hoặc tên mục",
  untitled: "Chưa đặt tên",
  what: (kind: "deck" | "note", deckKind: "cards" | "quiz" | null, count: number) =>
    kind === "note" ? "Ghi chú" : deckKind === "quiz" ? `Trắc nghiệm · ${count} câu` : deckKind === "cards" ? `Flashcard · ${count} thẻ` : `Bộ thẻ · ${count} mục`,
  to: (name: string) => `Gửi cho ${name || "một người dùng"}`,
  status: { pending: "Đang chờ", accepted: "Đã thêm", declined: "Đã bỏ qua" },
  summary: (pending: number, accepted: number, declined: number) => `${pending} đang chờ · ${accepted} đã thêm · ${declined} đã bỏ qua`,
  limit: (n: number) => `Hiện ${n} lần gửi gần nhất.`,
} as const;

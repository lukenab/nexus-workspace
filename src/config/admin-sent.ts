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
  status: { pending: "Đang chờ", accepted: "Đã thêm", declined: "Đã bỏ qua", revoked: "Đã thu hồi" },
  summary: (pending: number, accepted: number, declined: number, revoked = 0) => `${pending} đang chờ · ${accepted} đã thêm · ${declined} đã bỏ qua${revoked > 0 ? ` · ${revoked} đã thu hồi` : ""}`,
  revoke: "Thu hồi",
  revokeLabel: (title: string, to: string) => `Thu hồi “${title || "Chưa đặt tên"}” gửi cho ${to || "một người dùng"}`,
  revokeTitle: "Thu hồi mục này?",
  revokeAsk: "Người nhận sẽ không còn thấy nó.",
  keep: "Giữ lại",
  revokeAll: (n: number) => `Thu hồi ${n} mục đang chờ`,
  revokeAllTitle: (n: number) => `Thu hồi ${n} mục đang chờ?`,
  revokeAllAsk: "Người nhận sẽ không còn thấy chúng. Mục đã thêm hoặc đã bỏ qua không bị đụng tới.",
  revoked: (n: number) => (n === 1 ? "Đã thu hồi 1 mục." : `Đã thu hồi ${n} mục.`),
  nothingToRevoke: "Mục này đã được trả lời nên không thu hồi được nữa.",
  revokeFailed: "Chưa thu hồi được. Hãy thử lại.",
  limit: (n: number) => `Hiện ${n} lần gửi gần nhất.`,
} as const;

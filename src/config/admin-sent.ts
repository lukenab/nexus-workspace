/** Words of the "Đã gửi" tab of the admin page: what the owner sent to other people (decks and notes) and what became of it, a line for each document with the people it went to. */
/** How many of the latest sends the tab asks for (the server allows 300): one for each person and each send, grouped by document on the page. */
export const SENT_LIMIT = 300;
/** The most shares one request to take back carries (the route takes 100); a longer list goes in several. */
export const REVOKE_CHUNK = 100;

export const SENT_COPY = {
  tab: "Đã gửi",
  title: "Đã gửi cho người dùng",
  loading: "Đang tải…",
  loadError: "Chưa tải được danh sách đã gửi. Hãy thử lại.",
  empty: "Bạn chưa gửi gì cho ai. Dùng “Gửi cho người dùng” ở menu của một bộ thẻ hoặc ghi chú.",
  noMatch: "Không có mục nào khớp.",
  searchLabel: "Tìm trong những mục đã gửi",
  searchPlaceholder: "Tìm theo tên người nhận hoặc tên tài liệu",
  untitled: "Chưa đặt tên",
  someone: "Một người dùng",
  what: (kind: "deck" | "note", deckKind: "cards" | "quiz" | null, count: number) =>
    kind === "note" ? "Ghi chú" : deckKind === "quiz" ? `Trắc nghiệm · ${count} câu` : deckKind === "cards" ? `Flashcard · ${count} thẻ` : `Bộ thẻ · ${count} mục`,
  to: (name: string) => `Gửi cho ${name || "một người dùng"}`,
  status: { pending: "Đang chờ", accepted: "Đã thêm", declined: "Đã bỏ qua", revoked: "Đã thu hồi" },
  /** "8 đã thêm · 3 đang chờ · 1 đã bỏ qua": what became of it for the people, the states nobody is in left out. */
  tally: (c: { pending: number; accepted: number; declined: number; revoked: number }) => {
    const parts = [c.accepted > 0 && `${c.accepted} đã thêm`, c.pending > 0 && `${c.pending} đang chờ`, c.declined > 0 && `${c.declined} đã bỏ qua`, c.revoked > 0 && `${c.revoked} đã thu hồi`].filter(Boolean);
    return parts.length ? parts.join(" · ") : "Chưa có ai";
  },
  docs: (n: number) => `${n} tài liệu`,
  people: (n: number) => `${n} người`,
  lastSent: (day: string) => `gửi ${day}`,
  filterLabel: "Lọc theo trạng thái",
  filterAll: "Tất cả",
  expand: (title: string) => `Xem người nhận của “${title || "Chưa đặt tên"}”`,
  barLabel: (text: string) => `Tiến độ: ${text}`,
  /** The time beside a person's state: when it was sent while it waits, otherwise when it was answered or taken back. */
  when: { pending: "Gửi lúc", accepted: "Thêm lúc", declined: "Bỏ qua lúc", revoked: "Thu hồi lúc" },
  revokeDoc: (n: number) => `Thu hồi ${n} đang chờ`,
  revokeDocLabel: (title: string, n: number) => `Thu hồi ${n} mục đang chờ của “${title || "Chưa đặt tên"}”`,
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

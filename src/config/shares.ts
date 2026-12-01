import { NOTE_ICONS } from "@/config/notes";

/** Sending a deck or a note to another person (the owner only) and receiving one (everybody): the dialog, the bell section, and what they say. */
/** The little picture of a deck (a book) and of a note (a page). */
export const SHARE_ICONS = { deck: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13", note: NOTE_ICONS.doc } as const;

export const SHARE_COPY = {
  action: "Gửi cho người dùng",
  title: "Gửi cho người dùng",
  kinds: { deck: "Bộ thẻ", note: "Ghi chú" },
  what: (kind: "deck" | "note", title: string, count: number) => (kind === "deck" ? `Bộ thẻ “${title || "Chưa đặt tên"}” · ${count} mục` : `Ghi chú “${title || "Chưa đặt tên"}”`),
  search: "Tìm theo tên hoặc email",
  noPeople: "Chưa có người dùng nào khác để gửi.",
  noMatch: "Không có ai khớp.",
  loading: "Đang tải danh sách…",
  loadFailed: "Chưa tải được danh sách người dùng. Hãy thử lại.",
  hint: "Người nhận thấy trong chuông thông báo và tự chọn có thêm vào dữ liệu của họ hay không. Họ nhận một bản sao; bản gốc của bạn không đổi.",
  send: "Gửi",
  sending: "Đang gửi…",
  cancel: "Hủy",
  sent: (title: string, to: string) => `Đã gửi “${title || "Chưa đặt tên"}” cho ${to}.`,
  notSynced: "Mục này chưa được lưu lên máy chủ. Hãy đợi vài giây rồi gửi lại.",
  failed: "Chưa gửi được. Hãy thử lại.",
  anonymous: "Người dùng chưa đặt tên",
  // the bell
  section: "Được gửi cho bạn",
  from: (name: string) => `Từ ${name || "một người dùng"}`,
  accept: "Thêm vào của tôi",
  decline: "Bỏ qua",
  accepted: (kind: "deck" | "note", title: string) => (kind === "deck" ? `Đã thêm bộ thẻ “${title}” vào Học tập.` : `Đã thêm ghi chú “${title}” vào Hộp thư.`),
  open: "Mở",
  declined: "Đã bỏ qua.",
  answerFailed: "Chưa trả lời được. Hãy thử lại.",
  gone: "Mục này không còn nữa.",
} as const;

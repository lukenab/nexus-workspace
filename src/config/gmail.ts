/**
 * Gmail in Hộp thư. The screens run on a preview for now: sample emails and a simulated sync (the real connection
 * is the server side described in docs/database.md and PROMPT_MULTIUSER.md, Part B).
 */

/** Emails taken the first time, and by each later sync, in the preview. */
export const GMAIL_FIRST_TAKE = 10;
export const GMAIL_MORE_TAKE = 2;
/** Length of a simulated sync. */
export const GMAIL_RUN_MS = 1100;
/** Opening Hộp thư syncs again after this long (the real one waits 15 minutes between two calls). */
export const GMAIL_AUTO_MS = 20_000;

export const GMAIL_COPY = {
  connectTitle: "Kết nối Gmail với Hộp thư",
  connectBody: "Tự động đưa email mới vào Hộp thư để bạn xem và lưu thành ghi chú. Nexus chỉ có quyền đọc, không gửi hay xóa email.",
  connectButton: "Kết nối Gmail",
  locked: "Liên hệ chủ Nexus để sử dụng tính năng Gmail.",
  connected: "Gmail đã kết nối",
  fetching: "Đang lấy email…",
  checking: "Đang kiểm tra…",
  never: "Chưa cập nhật",
  manage: "Quản lý trong Cài đặt",
  settingsOff: "Đưa email mới vào Hộp thư. Chỉ đọc, không gửi hay xóa email.",
  sync: "Đồng bộ ngay",
  syncing: "Đang đồng bộ…",
  disconnect: "Ngắt kết nối",
  allSeen: "Đã xem hết email. Không còn email chờ.",
  reconnect: "Kết nối lại",
  reauthTitle: "Gmail cần kết nối lại",
  reauthBody: "Quyền truy cập đã hết hạn hoặc bị thu hồi.",
  preview: "Bản xem trước: email mẫu, chưa kết nối Gmail thật. Tự đồng bộ khi mở Hộp thư: bản thật chờ 15 phút giữa hai lần, bản xem trước dùng 20 giây.",
  label: "Gmail",
  save: (subject: string) => `Lưu thành ghi chú: ${subject}`,
  skip: (subject: string) => `Bỏ qua: ${subject}`,
  open: (subject: string) => `Mở trong Gmail: ${subject}`,
} as const;

export const GMAIL_MESSAGES = {
  first: "Đã lấy 10 email gần nhất.",
  more: (n: number) => `Đã lấy ${n} email mới.`,
  none: "Không có email mới.",
  saved: "Đã lưu vào Hộp thư.",
  disconnected: "Đã ngắt kết nối Gmail. Ghi chú đã lưu vẫn được giữ.",
  openPreview: "Bản xem trước: bản thật sẽ mở email gốc trong Gmail.",
  connectedOk: "Đã kết nối Gmail.",
  denied: "Bạn chưa cho phép Nexus đọc Gmail.",
  connectError: "Không kết nối được Gmail. Hãy thử lại.",
  wait: "Vui lòng đợi vài giây rồi đồng bộ lại.",
  unavailable: "Gmail tạm thời không phản hồi. Hãy thử lại sau.",
  reauth: "Cần kết nối lại Gmail.",
  tryAgain: "Chưa làm được. Hãy thử lại.",
  signInAgain: "Hãy đăng xuất rồi đăng nhập lại để dùng Gmail.",
} as const;

/** 24×24 stroke paths. */
export const GMAIL_ICONS = {
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  bookmark: "M6 4h12v17l-6-4-6 4z",
  close: "M18 6L6 18M6 6l12 12",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
} as const;

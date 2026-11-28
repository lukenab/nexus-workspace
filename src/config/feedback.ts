/** What the owner can sort a message as (id "" is "not sorted yet"), and where they are with it. The ids are the ones the table allows (drizzle/0029). */
export const FEEDBACK_CATEGORIES = [
  { id: "bug", label: "Lỗi" },
  { id: "idea", label: "Đề xuất" },
  { id: "ui", label: "Giao diện" },
  { id: "other", label: "Khác" },
] as const;
export const FEEDBACK_STATUSES = [
  { id: "new", label: "Mới" },
  { id: "doing", label: "Đang làm" },
  { id: "done", label: "Xong" },
] as const;
export type FeedbackCategory = "" | (typeof FEEDBACK_CATEGORIES)[number]["id"];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]["id"];

/** Words of "Feedback Nexus" (the box at the bottom of the sidebar, and the list the owner reads on the admin page). */
export const FEEDBACK_COPY = {
  label: "FEEDBACK NEXUS",
  placeholder: "Chia sẻ cảm nhận, đề xuất tính năng hoặc báo cáo sự cố ở đây...",
  send: "Gửi góp ý",
  sending: "Đang gửi…",
  thanks: "Cảm ơn bạn đã góp ý cho Nexus!",
  failed: "Chưa gửi được. Hãy thử lại sau.",
  // the owner's page
  pageSubtitle: "Ý kiến người dùng gửi cho Nexus",
  adminTitle: "Góp ý từ người dùng",
  adminEmpty: "Chưa có góp ý nào.",
  adminRemove: "Xóa",
  adminRemoveFor: (email: string) => `Xóa góp ý của ${email}`,
  adminRemoved: "Đã xóa góp ý.",
  adminOn: (page: string) => `Ở trang ${page}`,
  allFilter: "Tất cả",
  allCategories: "Tất cả phân loại",
  allPages: "Tất cả trang",
  more: (email: string) => `Thao tác với góp ý của ${email}`,
  sortTitle: "Phân loại góp ý",
  uncategorized: "Chưa phân loại",
  categoryLabel: "Phân loại",
  statusLabel: "Trạng thái",
  pageLabel: "Trang",
  searchLabel: "Tìm trong góp ý",
  searchPlaceholder: "Tìm theo nội dung hoặc người gửi",
  noMatch: "Không có góp ý nào khớp bộ lọc.",
  clearFilters: "Bỏ lọc",
  count: (shown: number, total: number) => (shown === total ? `${total}` : `${shown}/${total}`),
  categoryFor: (email: string) => `Phân loại góp ý của ${email}`,
  statusFor: (email: string) => `Trạng thái góp ý của ${email}`,
  updated: "Đã cập nhật góp ý.",
} as const;

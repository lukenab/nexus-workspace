/** Words of "Feedback Nexus" (the box at the bottom of the sidebar, and the list the owner reads on the admin page). */
export const FEEDBACK_COPY = {
  label: "FEEDBACK NEXUS",
  placeholder: "Chia sẻ cảm nhận, đề xuất tính năng hoặc báo cáo sự cố ở đây 🫶",
  send: "Gửi góp ý",
  sending: "Đang gửi…",
  thanks: "Cảm ơn bạn đã góp ý cho Nexus!",
  failed: "Chưa gửi được. Hãy thử lại sau.",
  // the admin page
  adminTitle: "Góp ý từ người dùng",
  adminEmpty: "Chưa có góp ý nào.",
  adminRemove: "Xóa",
  adminRemoveFor: (email: string) => `Xóa góp ý của ${email}`,
  adminRemoved: "Đã xóa góp ý.",
  adminOn: (page: string) => `Ở trang ${page}`,
} as const;

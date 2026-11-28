/** The word the person types to confirm that the account is deleted for good (compared without regard to case). */
export const ACCOUNT_DELETE_WORD = "XÓA";

export const ACCOUNT_COPY = {
  exportTitle: "Xuất dữ liệu",
  exportText: "Tải về toàn bộ việc, ghi chú, thói quen, bộ thẻ và tiến độ của bạn dưới dạng một file JSON.",
  exportButton: "Xuất JSON",
  exportBusy: "Đang xuất…",
  exportDone: "Đã tải file dữ liệu về máy.",
  exportOff: "Cần kết nối máy chủ để xuất dữ liệu.",
  deleteTitle: "Xóa tài khoản",
  deleteText: "Xóa vĩnh viễn tài khoản và mọi dữ liệu của bạn trên máy chủ, kể cả tệp đã tải lên. Không thể khôi phục.",
  deleteButton: "Xóa tài khoản",
  dialogTitle: "Xóa tài khoản vĩnh viễn?",
  dialogText: "Việc, ghi chú, thói quen, bộ thẻ, tài liệu, tiến độ và kết nối Gmail (nếu có) sẽ bị xóa khỏi máy chủ ngay và không lấy lại được. Bạn nên xuất dữ liệu trước.",
  dialogLabel: `Gõ ${ACCOUNT_DELETE_WORD} để xác nhận`,
  dialogCancel: "Hủy",
  dialogConfirm: "Xóa vĩnh viễn",
  dialogBusy: "Đang xóa…",
} as const;

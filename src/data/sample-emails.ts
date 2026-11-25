import type { GmailItem } from "@/types/gmail";

/** Sample emails for the Hộp thư preview; ids g1… are in the order they "arrive". */
export const SAMPLE_EMAILS: GmailItem[] = [
  { id: "g1", from: "Giảng viên SDN302", subject: "Nhắc nộp bài lab 5 trước thứ Sáu", snippet: "Các bạn nộp mã nguồn và file README lên LMS trước 23:59 thứ Sáu. Bài nộp trễ sẽ bị trừ điểm.", time: "15:48" },
  { id: "g2", from: "GitHub", subject: "[lukenab/Nexus] Dependabot: nâng cấp next lên bản vá mới", snippet: "Dependabot đã mở một pull request để cập nhật next. Xem changelog trước khi merge.", time: "14:20" },
  { id: "g3", from: "Vercel", subject: "Bản triển khai Nexus đã sẵn sàng", snippet: "Bản xem trước của nhánh main đã được triển khai thành công.", time: "12:05" },
  { id: "g4", from: "Phòng Đào tạo", subject: "Thông báo lịch thi cuối kỳ", snippet: "Lịch thi các môn đã được đăng trên cổng sinh viên. Kiểm tra phòng thi và giờ thi của bạn.", time: "09:30" },
  { id: "g5", from: "Nhóm EXE101", subject: "Họp nhóm sáng thứ Bảy", snippet: "Họp lúc 9:00 để chốt bản demo. Mọi người chuẩn bị phần của mình trước.", time: "08:15" },
  { id: "g6", from: "Google Cloud", subject: "Màn hình đồng ý OAuth cần bổ sung thông tin", snippet: "Thêm email hỗ trợ và đường dẫn chính sách quyền riêng tư để hoàn tất cấu hình ứng dụng.", time: "07:40" },
  { id: "g7", from: "Neon", subject: "Cơ sở dữ liệu nexus-db đã sẵn sàng", snippet: "Lấy chuỗi kết nối trong bảng điều khiển và thêm vào biến môi trường.", time: "Hôm qua" },
  { id: "g8", from: "Giảng viên MMA301", subject: "Đề cương ôn tập giữa kỳ", snippet: "Đề cương gồm 4 chương đầu. Các bạn chuẩn bị câu hỏi trước buổi ôn.", time: "Hôm qua" },
  { id: "g9", from: "Thư viện", subject: "Sách bạn mượn sắp đến hạn trả", snippet: "Có 1 tài liệu đến hạn trả trong 2 ngày tới. Gia hạn trên cổng thư viện nếu cần.", time: "2 ngày trước" },
  { id: "g10", from: "CLB Lập trình", subject: "Mời tham gia hackathon cuối tháng", snippet: "Đăng ký theo nhóm 3 đến 5 người trước ngày 28/11.", time: "2 ngày trước" },
  { id: "g11", from: "Nhóm EXE101", subject: "Cập nhật phân công báo cáo", snippet: "Mình đã cập nhật bảng phân công. Mọi người kiểm tra phần của mình.", time: "Vừa nhận" },
  { id: "g12", from: "GitHub", subject: "Bạn được mời cộng tác vào một repository", snippet: "Chấp nhận lời mời để xem mã nguồn và mở pull request.", time: "Vừa nhận" },
];

import type { Metadata } from "next";
import { Contact, LegalPage, P, Section, Ul } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Chính sách quyền riêng tư">
      <P>
        Nexus là ứng dụng quản lý lịch trình cá nhân (việc, ghi chú, thói quen, học tập). Trang này nói rõ Nexus thu thập gì, dùng vào việc gì, lưu ở
        đâu và bạn kiểm soát dữ liệu của mình như thế nào. Nexus hiện đang ở giai đoạn thử nghiệm.
      </P>

      <Section title="1. Dữ liệu Nexus thu thập">
        <Ul>
          <li>
            <strong>Khi bạn đăng nhập bằng Google:</strong> tên, địa chỉ email và ảnh đại diện của tài khoản Google. Nexus chỉ xin quyền cơ bản
            (openid, email, profile). Nexus không nhận mật khẩu Google của bạn.
          </li>
          <li>
            <strong>Dữ liệu bạn nhập:</strong> việc, ghi chú, thói quen, bộ thẻ, tài liệu học tập (tệp bạn tải lên), số phút tập trung và cài đặt.
            Dữ liệu được lưu riêng theo từng tài khoản trên máy chủ của Nexus (cơ sở dữ liệu và kho tệp riêng tư, xem mục 4), và một bản được giữ
            trong trình duyệt của bạn (localStorage) để ứng dụng chạy nhanh và dùng được khi mất mạng.
          </li>
          <li>
            <strong>Dữ liệu kỹ thuật:</strong> cookie phiên đăng nhập, thông tin lỗi khi ứng dụng gặp sự cố (xem mục 4), và thời điểm bạn mở Nexus gần
            nhất (chỉ ghi một mốc thời gian, tối đa mỗi giờ một lần, không ghi trang bạn xem hay việc bạn làm), và số lượt xem trang ở dạng ẩn danh
            (đường dẫn trang, không kèm tham số, không dùng cookie, không gắn với tài khoản của bạn; xem mục 4).
          </li>
        </Ul>
      </Section>

      <Section title="2. Nexus dùng dữ liệu để làm gì">
        <Ul>
          <li>Xác nhận bạn là ai và cho phép bạn vào đúng tài khoản của mình.</li>
          <li>Hiển thị tên và ảnh của bạn trong ứng dụng.</li>
          <li>Giữ ứng dụng chạy ổn định, giới hạn lạm dụng và sửa lỗi.</li>
          <li>
            Cho người vận hành xem số lượng người dùng, số người đã mở Nexus gần đây, và địa chỉ email trong danh sách mời để quản lý ai được vào.
            Người vận hành không xem được nội dung bạn nhập qua trang này.
          </li>
        </Ul>
        <P>Nexus không bán dữ liệu của bạn, không dùng dữ liệu của bạn để quảng cáo và không chia sẻ cho bên thứ ba ngoài những dịch vụ kỹ thuật ở mục 4.</P>
      </Section>

      <Section title="3. Gmail (tính năng thử nghiệm, chỉ cho người được mời)">
        <P>
          Tính năng này có thể đang tắt. Nếu bạn được mời thử và tự chọn &quot;Kết nối Gmail&quot;, Nexus xin quyền <strong>chỉ đọc</strong> (gmail.readonly). Nexus lấy tối đa 10 email gần nhất
          và chỉ lưu người gửi, tiêu đề, đoạn trích ngắn, thời gian nhận và mã email. Nexus không lưu nội dung đầy đủ của email, không gửi, không xóa
          và không sửa email nào của bạn. Mã truy cập được mã hóa trước khi lưu. Bạn có thể ngắt kết nối bất cứ lúc nào trong Cài đặt, hoặc thu hồi
          quyền tại{" "}
          <a href="https://myaccount.google.com/permissions" className="font-semibold text-accent">
            myaccount.google.com/permissions
          </a>
          .
        </P>
        <P>
          Việc Nexus sử dụng và chuyển giao thông tin nhận được từ Google APIs tuân thủ{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" className="font-semibold text-accent">
            Chính sách Dữ liệu Người dùng của Google API Services
          </a>
          , bao gồm các yêu cầu về Sử dụng Hạn chế (Limited Use).
        </P>
      </Section>

      <Section title="4. Dịch vụ bên thứ ba Nexus dùng">
        <Ul>
          <li>
            <strong>Google:</strong> đăng nhập.
          </li>
          <li>
            <strong>Vercel:</strong> chạy ứng dụng và đếm lượt xem trang ẩn danh (Vercel Web Analytics: không cookie, không gắn với tài khoản, không ghi nội dung bạn nhập).
          </li>
          <li>
            <strong>Neon (máy chủ tại Singapore):</strong> cơ sở dữ liệu lưu tài khoản của bạn (tên, email, ảnh) và dữ liệu thiết lập tài khoản.
          </li>
          <li>
            <strong>Cloudflare R2:</strong> kho tệp riêng tư lưu các tài liệu bạn tải lên; chỉ bạn mở được tệp của mình, bằng đường dẫn tạm thời.
          </li>
          <li>
            <strong>Upstash:</strong> đếm số yêu cầu để chống lạm dụng; chỉ lưu mã định danh tạm thời.
          </li>
          <li>
            <strong>Sentry:</strong> nhận báo lỗi. Báo lỗi chỉ cho biết lỗi xảy ra ở đâu; Nexus loại bỏ thông tin người dùng, cookie và nội dung
            trước khi gửi.
          </li>
          <li>
            <strong>Spotify:</strong> chỉ khi bạn tự kết nối để phát nhạc.
          </li>
        </Ul>
      </Section>

      <Section title="5. Quyền của bạn">
        <Ul>
          <li>Tải toàn bộ dữ liệu của bạn về dạng file JSON bất cứ lúc nào: Cài đặt → Tài khoản → Xuất dữ liệu.</li>
          <li>
            Xóa vĩnh viễn tài khoản và mọi dữ liệu của bạn trên máy chủ, kể cả tệp đã tải lên: Cài đặt → Tài khoản → Xóa tài khoản. Việc xóa có hiệu lực ngay và không
            thể khôi phục. Nếu cần hỗ trợ, bạn có thể liên hệ ở mục 7.
          </li>
          <li>Xóa dữ liệu lưu trong trình duyệt bất cứ lúc nào bằng cách xóa dữ liệu trang web của Nexus trong cài đặt trình duyệt.</li>
          <li>Thu hồi quyền truy cập của Nexus vào tài khoản Google tại trang quản lý quyền của Google (đường dẫn ở mục 3).</li>
        </Ul>
      </Section>

      <Section title="6. Thay đổi chính sách">
        <P>
          Nexus có thể cập nhật chính sách này khi tính năng thay đổi. Ngày cập nhật gần nhất ở đầu trang. Thay đổi quan trọng sẽ được thông báo trong
          ứng dụng.
        </P>
      </Section>

      <Section title="7. Liên hệ">
        <Contact />
      </Section>
    </LegalPage>
  );
}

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
            Dữ liệu được lưu riêng theo từng tài khoản trên máy chủ của Nexus (cơ sở dữ liệu và kho tệp riêng tư, xem mục 5), và một bản được giữ
            trong trình duyệt của bạn (localStorage) để ứng dụng chạy nhanh và dùng được khi mất mạng.
          </li>
          <li>
            <strong>Dữ liệu kỹ thuật:</strong> cookie phiên đăng nhập, và thông tin lỗi khi ứng dụng gặp sự cố (xem mục 5).
          </li>
        </Ul>
      </Section>

      <Section title="2. Nexus dùng dữ liệu để làm gì">
        <Ul>
          <li>Xác nhận bạn là ai và cho phép bạn vào đúng tài khoản của mình.</li>
          <li>Hiển thị tên và ảnh của bạn trong ứng dụng.</li>
          <li>Giữ ứng dụng chạy ổn định, giới hạn lạm dụng và sửa lỗi.</li>
        </Ul>
        <P>Nexus không bán dữ liệu của bạn, không dùng dữ liệu của bạn để quảng cáo và không chia sẻ cho bên thứ ba ngoài những dịch vụ kỹ thuật ở mục 5.</P>
      </Section>

      <Section title="3. Gmail (tính năng thử nghiệm, chỉ cho người được mời)">
        <P>
          Nếu bạn được mời thử và tự chọn &quot;Kết nối Gmail&quot;, Nexus xin quyền <strong>chỉ đọc</strong> (gmail.readonly). Nexus lấy tối đa 10 email gần nhất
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

      <Section title="4. Tạo bộ thẻ bằng AI (tùy chọn)">
        <P>
          Tính năng này chỉ chạy khi chính bạn bấm &quot;Tạo bằng AI&quot; hoặc &quot;Giải thích thêm&quot;, và chỉ sau khi bạn đồng ý ở lần đầu.
        </P>
        <Ul>
          <li>
            <strong>Nội dung được gửi:</strong> với &quot;Tạo bằng AI&quot;, tệp tài liệu bạn chọn (kèm phần &quot;tập trung vào&quot; bạn gõ, nếu có);
            với &quot;Giải thích thêm&quot;, chữ trên một thẻ. Không gửi tên, email hay dữ liệu nào khác của bạn.
          </li>
          <li>
            <strong>Gửi cho ai:</strong> Google, qua Gemini API, trên gói trả phí. Theo điều khoản của Google cho gói này, Google không dùng nội dung
            gửi qua API để cải thiện sản phẩm của họ; Google có thể ghi lại nội dung trong thời gian giới hạn để phát hiện lạm dụng.
          </li>
          <li>
            <strong>Nexus lưu gì:</strong> kết quả chờ bạn xem lại được giữ tối đa 24 giờ rồi xóa; Nexus chỉ lưu số lần dùng và số token để giới hạn theo
            ngày và theo tháng, không lưu nội dung tài liệu trong nhật ký. Bộ thẻ chỉ được lưu khi bạn bấm &quot;Lưu&quot;.
          </li>
          <li>
            <strong>Lưu ý:</strong> AI có thể sai. Đừng tải lên tài liệu chứa thông tin nhạy cảm hoặc tài liệu bạn không có quyền sử dụng. Bạn có thể
            không dùng tính năng này mà vẫn dùng đầy đủ phần còn lại của Nexus.
          </li>
        </Ul>
      </Section>

      <Section title="5. Dịch vụ bên thứ ba Nexus dùng">
        <Ul>
          <li>
            <strong>Google:</strong> đăng nhập, và (khi bạn dùng tính năng ở mục 4) Gemini API để tạo thẻ.
          </li>
          <li>
            <strong>Vercel:</strong> chạy ứng dụng.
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

      <Section title="6. Quyền của bạn">
        <Ul>
          <li>Yêu cầu xem hoặc xóa dữ liệu tài khoản của bạn bằng cách liên hệ ở mục 8. Nexus sẽ xử lý trong thời gian hợp lý.</li>
          <li>Xóa dữ liệu lưu trong trình duyệt bất cứ lúc nào bằng cách xóa dữ liệu trang web của Nexus trong cài đặt trình duyệt.</li>
          <li>Thu hồi quyền truy cập của Nexus vào tài khoản Google tại trang quản lý quyền của Google (đường dẫn ở mục 3).</li>
        </Ul>
      </Section>

      <Section title="7. Thay đổi chính sách">
        <P>
          Nexus có thể cập nhật chính sách này khi tính năng thay đổi. Ngày cập nhật gần nhất ở đầu trang. Thay đổi quan trọng sẽ được thông báo trong
          ứng dụng.
        </P>
      </Section>

      <Section title="8. Liên hệ">
        <Contact />
      </Section>
    </LegalPage>
  );
}

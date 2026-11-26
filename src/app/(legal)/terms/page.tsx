import type { Metadata } from "next";
import { Contact, LegalPage, P, Section, Ul } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Điều khoản sử dụng" };

export default function TermsPage() {
  return (
    <LegalPage title="Điều khoản sử dụng">
      <P>Khi đăng nhập và sử dụng Nexus, bạn đồng ý với các điều khoản dưới đây. Nếu không đồng ý, vui lòng không sử dụng dịch vụ.</P>

      <Section title="1. Dịch vụ thử nghiệm">
        <P>
          Nexus đang ở giai đoạn thử nghiệm và được cung cấp &quot;nguyên trạng&quot;. Tính năng có thể thay đổi, tạm ngừng hoặc chấm dứt mà không báo trước.
          Dữ liệu của bạn có thể bị mất do lỗi, thay đổi hệ thống hoặc xóa dữ liệu trình duyệt. Hãy tự sao lưu những thông tin quan trọng.
        </P>
      </Section>

      <Section title="2. Tài khoản">
        <Ul>
          <li>Bạn đăng nhập bằng tài khoản Google của chính mình và chịu trách nhiệm về việc bảo mật tài khoản đó.</li>
          <li>Một số tính năng thử nghiệm (ví dụ Gmail) chỉ dành cho người được mời và có thể bị giới hạn hoặc tắt bất cứ lúc nào.</li>
        </Ul>
      </Section>

      <Section title="3. Cách sử dụng hợp lệ">
        <P>Bạn đồng ý không:</P>
        <Ul>
          <li>tấn công, dò quét, làm quá tải hoặc cố truy cập trái phép vào hệ thống hay dữ liệu của người khác;</li>
          <li>dùng Nexus để lưu hoặc phát tán nội dung vi phạm pháp luật hoặc xâm phạm quyền của người khác;</li>
          <li>dùng công cụ tự động để tạo tải bất thường hoặc vượt qua các giới hạn sử dụng.</li>
        </Ul>
        <P>Nexus có thể hạn chế hoặc chấm dứt quyền truy cập của tài khoản vi phạm.</P>
      </Section>

      <Section title="4. Nội dung của bạn">
        <P>
          Nội dung bạn tạo trong Nexus (việc, ghi chú, thói quen, bộ thẻ…) thuộc về bạn. Nexus chỉ xử lý nội dung đó để cung cấp dịch vụ cho bạn, theo{" "}
          <a href="/privacy" className="font-semibold text-accent">
            Chính sách quyền riêng tư
          </a>
          .
        </P>
      </Section>

      <Section title="5. Giới hạn trách nhiệm">
        <P>
          Trong phạm vi pháp luật cho phép, Nexus không chịu trách nhiệm về thiệt hại gián tiếp hoặc mất dữ liệu phát sinh từ việc sử dụng hoặc không thể sử
          dụng dịch vụ trong giai đoạn thử nghiệm.
        </P>
      </Section>

      <Section title="6. Thay đổi điều khoản">
        <P>Nexus có thể cập nhật điều khoản này. Ngày cập nhật gần nhất ở đầu trang. Tiếp tục sử dụng sau khi thay đổi nghĩa là bạn chấp nhận điều khoản mới.</P>
      </Section>

      <Section title="7. Liên hệ">
        <Contact />
      </Section>
    </LegalPage>
  );
}

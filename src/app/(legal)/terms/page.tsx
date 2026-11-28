import type { Metadata } from "next";
import { LegalPage, P, Section, Ul } from "@/components/legal/legal-page";
import { contactEmail } from "@/config/legal";

export const metadata: Metadata = { title: "Điều khoản sử dụng" };

export default function TermsPage() {
  const email = contactEmail();
  return (
    <LegalPage title="Điều khoản sử dụng">
      <P>Chào mừng bạn đến với Nexus.</P>
      <P>
        Các Điều khoản sử dụng này quy định những điều kiện và nguyên tắc áp dụng khi bạn truy cập và sử dụng nền tảng Nexus. Bằng việc đăng nhập hoặc tiếp tục sử dụng dịch vụ,
        bạn xác nhận đã đọc, hiểu và đồng ý tuân thủ các điều khoản dưới đây.
      </P>
      <P>Nếu không đồng ý với bất kỳ nội dung nào trong các điều khoản này, vui lòng ngừng truy cập và sử dụng Nexus.</P>

      <Section title="1. Tình trạng cung cấp dịch vụ">
        <P>Nexus hiện đang trong giai đoạn thử nghiệm (Beta).</P>
        <P>
          Trong giai đoạn này, Nexus có thể điều chỉnh, bổ sung, tạm ngừng hoặc chấm dứt một phần hay toàn bộ tính năng của dịch vụ mà không cần thông báo trước.
        </P>
        <P>
          Do đặc thù của giai đoạn thử nghiệm, Nexus không đảm bảo dịch vụ sẽ hoạt động liên tục, ổn định hoặc không phát sinh lỗi. Dữ liệu của người dùng có thể bị ảnh hưởng hoặc
          mất mát do sự cố kỹ thuật, thay đổi hệ thống hoặc các nguyên nhân khác, bao gồm việc xóa dữ liệu lưu trữ trên trình duyệt.
        </P>
        <P>Người dùng có trách nhiệm chủ động sao lưu các thông tin và dữ liệu quan trọng nhằm hạn chế rủi ro mất mát trong quá trình sử dụng.</P>
      </Section>

      <Section title="2. Tài khoản và quyền truy cập">
        <P>
          Người dùng đăng nhập vào Nexus thông qua tài khoản Google hợp lệ thuộc quyền kiểm soát của mình và chịu trách nhiệm bảo mật thông tin đăng nhập cũng như các hoạt động được
          thực hiện thông qua tài khoản đó.
        </P>
        <P>Nexus có quyền thay đổi phạm vi cung cấp, giới hạn hoặc tạm ngừng quyền truy cập vào các tính năng tùy theo nhu cầu vận hành và phát triển dịch vụ.</P>
        <P>Người dùng có trách nhiệm thông báo cho Nexus khi phát hiện hoặc nghi ngờ có hành vi truy cập trái phép liên quan đến tài khoản của mình.</P>
      </Section>

      <Section title="3. Quy tắc sử dụng dịch vụ">
        <P>Khi sử dụng Nexus, người dùng cam kết tuân thủ các quy định pháp luật hiện hành và không thực hiện các hành vi sau:</P>
        <Ul>
          <li>Can thiệp, tấn công, dò quét, gây quá tải hoặc tìm cách truy cập trái phép vào hệ thống, tài khoản hay dữ liệu của người dùng khác.</li>
          <li>Sử dụng Nexus để lưu trữ, truyền tải hoặc phát tán nội dung vi phạm pháp luật, xâm phạm quyền và lợi ích hợp pháp của tổ chức hoặc cá nhân khác.</li>
          <li>
            Sử dụng công cụ, tập lệnh hoặc phương thức tự động nhằm tạo lưu lượng truy cập bất thường, gây ảnh hưởng đến hoạt động của hệ thống hoặc vượt qua các giới hạn sử dụng được
            thiết lập.
          </li>
          <li>Thực hiện các hành vi khác có khả năng gây ảnh hưởng tiêu cực đến tính bảo mật, toàn vẹn hoặc khả năng vận hành của Nexus.</li>
        </Ul>
        <P>
          Nexus có quyền áp dụng các biện pháp cần thiết, bao gồm hạn chế hoặc chấm dứt quyền truy cập của người dùng, khi phát hiện hành vi vi phạm các quy định nêu trên.
        </P>
      </Section>

      <Section title="4. Nội dung và dữ liệu của người dùng">
        <P>
          Người dùng duy trì các quyền của mình đối với nội dung do mình tạo hoặc cung cấp trên Nexus, bao gồm nhưng không giới hạn ở công việc, ghi chú, thói quen và bộ thẻ.
        </P>
        <P>
          Nexus chỉ xử lý các nội dung và dữ liệu này trong phạm vi cần thiết để cung cấp, duy trì và cải thiện dịch vụ theo các quy định được nêu trong{" "}
          <a href="/privacy" className="font-semibold text-accent">
            Chính sách quyền riêng tư
          </a>
          .
        </P>
        <P>Việc thu thập, lưu trữ, sử dụng và xử lý dữ liệu cá nhân của người dùng được thực hiện theo Chính sách quyền riêng tư của Nexus.</P>
      </Section>

      <Section title="5. Giới hạn trách nhiệm">
        <P>
          Trong phạm vi pháp luật cho phép, Nexus được cung cấp mà không có bất kỳ cam kết hay bảo đảm nào về tính liên tục, tính sẵn sàng, độ chính xác hoặc khả năng đáp ứng mọi nhu
          cầu sử dụng của người dùng trong giai đoạn thử nghiệm.
        </P>
        <P>
          Nexus không chịu trách nhiệm đối với các thiệt hại gián tiếp, thiệt hại phát sinh ngoài dự kiến hoặc tổn thất dữ liệu phát sinh từ việc sử dụng, gián đoạn hoặc không thể sử
          dụng dịch vụ, trong phạm vi pháp luật cho phép.
        </P>
        <P>Quy định này không loại trừ các trách nhiệm mà pháp luật hiện hành không cho phép miễn trừ hoặc giới hạn.</P>
      </Section>

      <Section title="6. Sửa đổi và cập nhật điều khoản">
        <P>Nexus có quyền sửa đổi, bổ sung hoặc cập nhật các Điều khoản sử dụng này nhằm phù hợp với quá trình phát triển và vận hành dịch vụ.</P>
        <P>
          Mọi thay đổi sẽ được phản ánh thông qua ngày cập nhật gần nhất tại đầu trang. Người dùng có trách nhiệm chủ động theo dõi các nội dung được cập nhật.
        </P>
        <P>
          Việc tiếp tục truy cập và sử dụng Nexus sau thời điểm các điều khoản được sửa đổi có hiệu lực được xem là sự chấp thuận của người dùng đối với nội dung cập nhật, trong phạm vi
          pháp luật cho phép.
        </P>
      </Section>

      <Section title="7. Thông tin liên hệ">
        <P>
          Nếu có bất kỳ câu hỏi, phản hồi hoặc yêu cầu nào liên quan đến việc sử dụng Nexus và dữ liệu cá nhân, người dùng có thể liên hệ với đơn vị quản lý dịch vụ thông qua địa chỉ
          email:
        </P>
        {email ? (
          <P>
            <a href={`mailto:${email}`} className="font-semibold text-accent">
              {email}
            </a>
          </P>
        ) : (
          <P>(địa chỉ liên hệ đang được cập nhật)</P>
        )}
      </Section>
    </LegalPage>
  );
}

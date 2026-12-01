import type { Metadata } from "next";
import { LegalPage, P, Section, Ul } from "@/components/legal/legal-page";
import { contactEmail } from "@/config/legal";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư" };

export default function PrivacyPage() {
  const email = contactEmail();
  return (
    <LegalPage title="Chính sách quyền riêng tư">
      <P>Nexus tôn trọng quyền riêng tư và cam kết bảo vệ thông tin cá nhân của người dùng.</P>
      <P>
        Chính sách quyền riêng tư này giải thích cách Nexus thu thập, sử dụng, lưu trữ và bảo vệ dữ liệu của bạn trong quá trình sử dụng nền tảng, đồng thời cung
        cấp thông tin về các quyền mà bạn có thể thực hiện để kiểm soát dữ liệu của mình.
      </P>
      <P>Nexus hiện đang trong giai đoạn thử nghiệm (Beta). Vui lòng đọc kỹ chính sách này trước khi sử dụng dịch vụ.</P>

      <Section title="1. Thông tin và dữ liệu được thu thập">
        <P>Trong quá trình cung cấp dịch vụ, Nexus có thể thu thập và xử lý các nhóm dữ liệu sau:</P>

        <P>
          <strong>1.1. Thông tin tài khoản</strong>
        </P>
        <P>Khi đăng nhập thông qua Google, Nexus nhận các thông tin cơ bản từ tài khoản Google của bạn, bao gồm:</P>
        <Ul>
          <li>Họ tên hoặc tên hiển thị.</li>
          <li>Địa chỉ email.</li>
          <li>Ảnh đại diện.</li>
        </Ul>
        <P>Nexus không tiếp nhận hoặc lưu trữ mật khẩu tài khoản Google của bạn.</P>

        <P>
          <strong>1.2. Nội dung và dữ liệu do người dùng cung cấp</strong>
        </P>
        <P>Nexus thu thập và lưu trữ các dữ liệu mà bạn chủ động tạo hoặc cung cấp trong quá trình sử dụng ứng dụng, bao gồm:</P>
        <Ul>
          <li>Công việc và ghi chú cá nhân.</li>
          <li>Thói quen và hoạt động học tập.</li>
          <li>Bộ thẻ học tập, tài liệu học tập và tệp đính kèm vào việc do bạn tải lên.</li>
          <li>Thời lượng tập trung và các thông tin liên quan.</li>
          <li>Cài đặt và tùy chọn cá nhân trong ứng dụng.</li>
          <li>Phản hồi bạn chủ động gửi cho Nexus qua mục Feedback Nexus (nội dung, trang bạn đang xem và thời điểm gửi).</li>
        </Ul>
        <P>Các dữ liệu này được lưu trữ riêng theo từng tài khoản trên hệ thống máy chủ của Nexus, bao gồm cơ sở dữ liệu và kho lưu trữ tệp riêng tư.</P>
        <P>
          Khi bạn tạo tài khoản, Nexus thêm sẵn một ít dữ liệu mẫu (một ghi chú, vài việc, thói quen và bộ thẻ có chữ “Mẫu”) để bạn làm quen; bạn có thể xóa toàn bộ bằng nút “Xóa dữ liệu mẫu” bất cứ lúc nào. Người vận hành
          cũng có thể gửi cho bạn một bộ thẻ hoặc ghi chú: nó chỉ nằm trong thông báo của bạn cho đến khi bạn bấm “Thêm vào của tôi” (khi đó bạn nhận một bản sao) hoặc “Bỏ qua”.
        </P>

        <P>
          <strong>1.3. Dữ liệu kỹ thuật và dữ liệu sử dụng</strong>
        </P>
        <P>Nexus có thể thu thập một số thông tin kỹ thuật phục vụ việc vận hành, bảo mật và cải thiện chất lượng dịch vụ, bao gồm:</P>
        <Ul>
          <li>Thông tin lỗi kỹ thuật phát sinh trong quá trình sử dụng ứng dụng.</li>
          <li>
            Thời điểm truy cập Nexus gần nhất của tài khoản. Thông tin này chỉ được ghi nhận dưới dạng một mốc thời gian, tối đa một lần mỗi giờ; không bao gồm lịch sử
            trang đã xem hoặc các hoạt động cụ thể của người dùng.
          </li>
          <li>
            Dữ liệu lượt xem trang ở dạng ẩn danh, bao gồm đường dẫn trang đã truy cập (không bao gồm tham số URL). Dữ liệu này không sử dụng cookie và không được liên kết
            với tài khoản người dùng.
          </li>
        </Ul>
      </Section>

      <Section title="2. Mục đích sử dụng dữ liệu">
        <P>Nexus chỉ sử dụng dữ liệu thu thập được cho các mục đích liên quan trực tiếp đến việc cung cấp và vận hành dịch vụ, bao gồm:</P>
        <Ul>
          <li>
            <strong>Xác thực và quản lý tài khoản:</strong> Xác minh danh tính, quản lý quyền truy cập và bảo đảm người dùng truy cập đúng tài khoản của mình.
          </li>
          <li>
            <strong>Cá nhân hóa trải nghiệm:</strong> Hiển thị tên, ảnh đại diện và các thông tin cần thiết để phục vụ trải nghiệm sử dụng ứng dụng.
          </li>
          <li>
            <strong>Vận hành và bảo mật:</strong> Duy trì hoạt động ổn định, phát hiện hành vi lạm dụng, kiểm soát lưu lượng truy cập và khắc phục sự cố kỹ thuật.
          </li>
          <li>
            <strong>Quản lý dịch vụ:</strong> Cung cấp cho người vận hành các thông tin thống kê về số lượng tài khoản, thời điểm người dùng truy cập gần nhất và danh sách
            email được cấp quyền truy cập nhằm phục vụ công tác quản lý.
          </li>
          <li>
            <strong>Gửi nội dung cho người dùng:</strong> Để chọn người nhận, người vận hành xem được tên hiển thị và email của các tài khoản, và sau khi gửi biết bạn đã thêm hay bỏ qua nội dung đó. Việc này không cho
            người vận hành đọc nội dung cá nhân của bạn.
          </li>
        </Ul>
        <P>
          Người vận hành Nexus không truy cập nội dung cá nhân mà bạn tạo trong ứng dụng thông qua giao diện quản lý được sử dụng cho các mục đích nêu trên. Ngoại lệ duy nhất là phản hồi bạn chủ động
          gửi qua mục Feedback Nexus: người vận hành đọc được các phản hồi này để cải thiện sản phẩm.
        </P>
        <P>Nexus cam kết:</P>
        <Ul>
          <li>Không bán dữ liệu cá nhân hoặc nội dung của người dùng cho bên thứ ba.</li>
          <li>Không sử dụng dữ liệu của người dùng cho mục đích quảng cáo.</li>
          <li>Không chia sẻ dữ liệu với bên thứ ba ngoài phạm vi cần thiết để cung cấp và vận hành dịch vụ.</li>
        </Ul>
      </Section>

      <Section title="3. Lưu trữ và xử lý dữ liệu">
        <P>Nexus sử dụng các hệ thống lưu trữ và hạ tầng kỹ thuật nhằm phục vụ việc vận hành, duy trì và bảo đảm tính ổn định của nền tảng.</P>
        <P>
          Trong quá trình cung cấp dịch vụ, dữ liệu của người dùng có thể được xử lý bởi các đơn vị cung cấp dịch vụ kỹ thuật có liên quan, trong phạm vi cần thiết để hỗ trợ hoạt
          động của Nexus. Các hoạt động xử lý này được giới hạn theo mục đích cung cấp dịch vụ và các yêu cầu bảo mật có liên quan.
        </P>
        <P>Nexus áp dụng các biện pháp phù hợp nhằm hạn chế quyền truy cập trái phép, bảo vệ tính bảo mật và toàn vẹn của dữ liệu trong quá trình lưu trữ và xử lý.</P>
        <P>Một số dữ liệu có thể được lưu trữ hoặc xử lý trên hệ thống máy chủ đặt ngoài lãnh thổ Việt Nam, tùy thuộc vào hạ tầng kỹ thuật được sử dụng.</P>
        <P>Nexus không bán dữ liệu cá nhân của người dùng hoặc cho phép bên thứ ba sử dụng dữ liệu cho mục đích quảng cáo độc lập.</P>
      </Section>

      <Section title="4. Quyền và khả năng kiểm soát dữ liệu của người dùng">
        <P>Nexus cung cấp các chức năng và cơ chế hỗ trợ để người dùng quản lý thông tin cá nhân trong quá trình sử dụng dịch vụ.</P>
        <P>Người dùng có thể thực hiện các quyền liên quan đến dữ liệu của mình, bao gồm:</P>
        <Ul>
          <li>
            <strong>Quyền truy cập:</strong> Xem và kiểm tra các thông tin cá nhân được lưu trữ trên Nexus.
          </li>
          <li>
            <strong>Quyền xuất dữ liệu:</strong> Yêu cầu cung cấp bản sao dữ liệu cá nhân và nội dung do mình tạo trên nền tảng. Bạn có thể tự tải về tệp JSON bất cứ lúc nào tại
            Cài đặt → Tài khoản → Xuất dữ liệu.
          </li>
          <li>
            <strong>Quyền chỉnh sửa:</strong> Cập nhật hoặc điều chỉnh thông tin cá nhân khi cần thiết.
          </li>
          <li>
            <strong>Quyền yêu cầu xóa dữ liệu:</strong> Gửi yêu cầu xóa tài khoản hoặc dữ liệu cá nhân theo quy định pháp luật hiện hành. Bạn cũng có thể chủ động xóa tài khoản
            và dữ liệu liên quan thông qua chức năng được cung cấp trong ứng dụng.
          </li>
          <li>
            <strong>Quyền thu hồi quyền truy cập:</strong> Chủ động thu hồi các quyền đã cấp cho Nexus thông qua nền tảng quản lý tài khoản tương ứng.
          </li>
        </Ul>
        <P>Đối với các yêu cầu liên quan đến dữ liệu cá nhân, người dùng có thể liên hệ với Nexus thông qua thông tin được cung cấp tại Mục 6.</P>
      </Section>

      <Section title="5. Thay đổi chính sách quyền riêng tư">
        <P>Nexus có thể sửa đổi hoặc cập nhật chính sách này khi có thay đổi về tính năng, công nghệ, phương thức xử lý dữ liệu hoặc yêu cầu pháp lý có liên quan.</P>
        <P>
          Ngày cập nhật gần nhất sẽ được hiển thị tại đầu trang. Đối với những thay đổi quan trọng có ảnh hưởng đến quyền riêng tư hoặc cách thức xử lý dữ liệu của người dùng,
          Nexus sẽ thông báo thông qua ứng dụng.
        </P>
        <P>Người dùng được khuyến khích thường xuyên theo dõi chính sách này để nắm bắt những thay đổi có liên quan.</P>
      </Section>

      <Section title="6. Thông tin liên hệ">
        <P>
          Nếu có bất kỳ câu hỏi, phản hồi hoặc yêu cầu nào liên quan đến chính sách quyền riêng tư, việc xử lý dữ liệu cá nhân hoặc quyền của người dùng, vui lòng liên hệ với
          Nexus qua địa chỉ email:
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

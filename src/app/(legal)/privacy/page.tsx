import type { Metadata } from "next";
import { LegalPage, P, Section, Ul } from "@/components/legal/legal-page";
import { contactEmail } from "@/config/legal";

export const metadata: Metadata = { title: "Chính sách quyền riêng tư" };

const Code = ({ children }: { children: string }) => <code className="font-mono text-[13.5px]">{children}</code>;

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
        <P>
          Nexus chỉ yêu cầu các quyền xác thực cơ bản thông qua các phạm vi <Code>openid</Code>, <Code>email</Code> và <Code>profile</Code>. Nexus không tiếp nhận, truy cập hoặc lưu trữ
          mật khẩu tài khoản Google của bạn.
        </P>

        <P>
          <strong>1.2. Nội dung và dữ liệu do người dùng cung cấp</strong>
        </P>
        <P>Nexus thu thập và lưu trữ các dữ liệu mà bạn chủ động tạo hoặc cung cấp trong quá trình sử dụng ứng dụng, bao gồm:</P>
        <Ul>
          <li>Công việc và ghi chú cá nhân.</li>
          <li>Thói quen và hoạt động học tập.</li>
          <li>Bộ thẻ học tập và tài liệu học tập do bạn tải lên.</li>
          <li>Thời lượng tập trung và các thông tin liên quan.</li>
          <li>Cài đặt và tùy chọn cá nhân trong ứng dụng.</li>
        </Ul>
        <P>
          Các dữ liệu này được lưu trữ riêng theo từng tài khoản trên hệ thống máy chủ của Nexus, bao gồm cơ sở dữ liệu và kho lưu trữ tệp riêng tư. Đồng thời, một bản dữ
          liệu được lưu trong bộ nhớ trình duyệt (<Code>localStorage</Code>) nhằm cải thiện tốc độ truy cập và hỗ trợ một số chức năng khi thiết bị mất kết nối Internet.
        </P>

        <P>
          <strong>1.3. Dữ liệu kỹ thuật và dữ liệu sử dụng</strong>
        </P>
        <P>Nexus có thể thu thập một số thông tin kỹ thuật phục vụ việc vận hành, bảo mật và cải thiện chất lượng dịch vụ, bao gồm:</P>
        <Ul>
          <li>Cookie phục vụ quản lý phiên đăng nhập.</li>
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
        <P>Chi tiết về các dịch vụ kỹ thuật liên quan được trình bày tại Mục 4 của chính sách này.</P>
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
        </Ul>
        <P>Người vận hành Nexus không truy cập nội dung cá nhân mà bạn tạo trong ứng dụng thông qua giao diện quản lý được sử dụng cho các mục đích nêu trên.</P>
        <P>Nexus cam kết:</P>
        <Ul>
          <li>Không bán dữ liệu cá nhân hoặc nội dung của người dùng cho bên thứ ba.</li>
          <li>Không sử dụng dữ liệu của người dùng cho mục đích quảng cáo.</li>
          <li>Không chia sẻ dữ liệu với bên thứ ba ngoài phạm vi cần thiết để cung cấp và vận hành các dịch vụ kỹ thuật được nêu tại Mục 4.</li>
        </Ul>
      </Section>

      <Section title="3. Tính năng tích hợp Gmail">
        <P>Tính năng tích hợp Gmail là tính năng thử nghiệm, chỉ được cung cấp cho những người dùng được cấp quyền truy cập và có thể bị tạm ngừng hoặc ngừng cung cấp bất cứ lúc nào.</P>
        <P>
          Khi được mời tham gia thử nghiệm và chủ động lựa chọn kết nối Gmail, bạn đồng ý cấp cho Nexus quyền truy cập chỉ đọc thông qua phạm vi <Code>gmail.readonly</Code>.
        </P>
        <P>Trong phạm vi quyền được cấp, Nexus:</P>
        <Ul>
          <li>Truy xuất tối đa 10 email gần nhất từ tài khoản Gmail đã kết nối.</li>
          <li>Chỉ lưu trữ các thông tin cần thiết, bao gồm địa chỉ người gửi, tiêu đề email, đoạn trích nội dung ngắn, thời gian nhận và mã định danh email.</li>
          <li>Không lưu trữ toàn bộ nội dung email.</li>
          <li>Không gửi, chỉnh sửa hoặc xóa email thay mặt người dùng.</li>
          <li>Mã hóa mã truy cập trước khi lưu trữ.</li>
        </Ul>
        <P>
          Bạn có thể chủ động ngắt kết nối Gmail bất cứ lúc nào trong phần Cài đặt của Nexus hoặc thu hồi quyền truy cập của ứng dụng tại{" "}
          <a href="https://myaccount.google.com/permissions" className="font-semibold text-accent">
            Google Account Permissions
          </a>
          .
        </P>
        <P>
          Việc Nexus truy cập, sử dụng và chuyển giao thông tin nhận được thông qua Google APIs tuân thủ{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" className="font-semibold text-accent">
            Chính sách Dữ liệu Người dùng của Google API Services
          </a>
          , bao gồm các yêu cầu về Sử dụng Hạn chế (Limited Use).
        </P>
      </Section>

      <Section title="4. Lưu trữ và xử lý dữ liệu">
        <P>Nexus sử dụng các hệ thống lưu trữ và dịch vụ hạ tầng kỹ thuật phù hợp nhằm phục vụ việc vận hành, bảo mật và duy trì hoạt động của nền tảng.</P>
        <P>
          Dữ liệu của người dùng có thể được xử lý thông qua các nhà cung cấp dịch vụ kỹ thuật có liên quan trong phạm vi cần thiết để cung cấp dịch vụ. Các đơn vị này chỉ được
          phép xử lý dữ liệu theo mục đích và phạm vi cần thiết cho chức năng được giao.
        </P>
        <P>Các nhà cung cấp dịch vụ kỹ thuật hiện nay gồm:</P>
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
            <strong>Sentry:</strong> nhận báo lỗi. Báo lỗi chỉ cho biết lỗi xảy ra ở đâu; Nexus loại bỏ thông tin người dùng, cookie và nội dung trước khi gửi.
          </li>
          <li>
            <strong>Spotify:</strong> chỉ khi bạn tự kết nối để phát nhạc.
          </li>
        </Ul>
        <P>Nexus áp dụng các biện pháp phù hợp nhằm hạn chế quyền truy cập trái phép, bảo vệ tính bảo mật và toàn vẹn của dữ liệu trong quá trình lưu trữ và xử lý.</P>
        <P>Một số dữ liệu có thể được lưu trữ hoặc xử lý trên hệ thống máy chủ đặt ngoài lãnh thổ Việt Nam, tùy thuộc vào hạ tầng kỹ thuật được sử dụng.</P>
        <P>Nexus không bán dữ liệu cá nhân của người dùng hoặc cho phép bên thứ ba sử dụng dữ liệu cho mục đích quảng cáo độc lập.</P>
      </Section>

      <Section title="5. Quyền và khả năng kiểm soát dữ liệu của người dùng">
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
            <strong>Quyền yêu cầu xóa dữ liệu:</strong> Gửi yêu cầu xóa tài khoản hoặc dữ liệu cá nhân theo quy định pháp luật hiện hành. Bạn có thể tự xóa vĩnh viễn tài khoản và
            mọi dữ liệu trên máy chủ, kể cả tệp đã tải lên, tại Cài đặt → Tài khoản → Xóa tài khoản. Việc xóa có hiệu lực ngay và không thể khôi phục.
          </li>
          <li>
            <strong>Quyền thu hồi quyền truy cập:</strong> Chủ động thu hồi các quyền đã cấp cho Nexus thông qua nền tảng quản lý tài khoản tương ứng.
          </li>
        </Ul>
        <P>Đối với các yêu cầu liên quan đến dữ liệu cá nhân, người dùng có thể liên hệ với Nexus thông qua thông tin được cung cấp tại Mục 7.</P>
      </Section>

      <Section title="6. Thay đổi chính sách quyền riêng tư">
        <P>Nexus có thể sửa đổi hoặc cập nhật chính sách này khi có thay đổi về tính năng, công nghệ, phương thức xử lý dữ liệu hoặc yêu cầu pháp lý có liên quan.</P>
        <P>
          Ngày cập nhật gần nhất sẽ được hiển thị tại đầu trang. Đối với những thay đổi quan trọng có ảnh hưởng đến quyền riêng tư hoặc cách thức xử lý dữ liệu của người dùng,
          Nexus sẽ thông báo thông qua ứng dụng.
        </P>
        <P>Người dùng được khuyến khích thường xuyên theo dõi chính sách này để nắm bắt những thay đổi có liên quan.</P>
      </Section>

      <Section title="7. Thông tin liên hệ">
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

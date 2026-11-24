# Prompt cho Claude Code: Relax (Pomodoro + Spotify)

> Dùng sau `PROMPT_UPDATE.md` (Kế hoạch + Ghi chú). Gợi ý: **Opus 5.5** cho bước 0 và phần Spotify (OAuth), **Sonnet 5.5** cho phần còn lại.

---

Trang Relax của Nexus vừa được thiết kế lại. Hãy cập nhật code cho khớp bản xem trước.

## Tài liệu (`docs/nexus-handoff/`)
- `SPEC.md` **mục 6** (Relax mới: bỏ đồng hồ, khối Âm nhạc có hai tab, khối Hẹn giờ có Pomodoro, chip trên thanh trên cùng) và **mục 12** (Spotify Web Playback SDK).
- `reference/data.ts`: phần "Relax: Pomodoro & Spotify (bổ sung)" ở cuối file.
- `reference/artifact-source.html`: markup và logic mới nhất. Xem các hàm `pomCfg`, `pomRemain`, `pomAdvance` và phần `sp` để biết hành vi chính xác.

## Việc cần làm

**Giai đoạn A: Giao diện và Pomodoro (chưa cần Spotify thật)**
1. Relax: bỏ khối đồng hồ.
2. Khối **Âm nhạc** có tablist **Spotify · Âm thanh nền**. Tab Âm thanh nền là khối cũ. Tab Spotify dựng đủ hai trạng thái (chưa kết nối / đã kết nối) theo SPEC 6.2, tạm dùng `MOCK_TRACKS`, phía sau là interface `MusicPlayer` để giai đoạn B thay bằng SDK thật.
3. Khối **Hẹn giờ** có tablist **Pomodoro · Nghỉ nhanh**:
   - Pomodoro: mẫu 50/10 mặc định, 25/5, Tùy chỉnh; vòng tiến độ; phiên và chấm; gắn với việc ở Kế hoạch và đếm phiên; Bắt đầu / Tạm dừng / Tiếp tục, Bỏ qua, Đặt lại; tự bắt đầu giai đoạn kế.
   - Nghỉ nhanh: giữ như cũ.
4. Store `pomodoro` (Zustand, persist):
   - tính giờ theo `endAt`, không đếm lùi từng giây;
   - một interval 1 giây dùng chung để cập nhật giao diện và chuyển giai đoạn;
   - tải lại trang vẫn đúng giờ;
   - phát âm báo theo cài đặt;
   - toast theo `POMODORO_MESSAGES`;
   - cập nhật tiêu đề tab khi đang chạy.
5. **Chip Pomodoro** trên thanh trên cùng ở mọi trang (SPEC 6.4).
6. **Nền đứng yên khi tập trung:** khi Pomodoro đang chạy ở giai đoạn tập trung, `effectiveLevel` trả về 0 ở mọi trang. Relax hiện dòng ghi chú tương ứng.
7. **Tạm dừng nhạc khi nghỉ:** nối Pomodoro với `MusicPlayer` (pause khi sang nghỉ, resume khi vào tập trung nếu chính Pomodoro đã dừng).

**Giai đoạn B: Spotify thật** (SPEC mục 12)

8. **Trước khi code, hướng dẫn tôi từng bước tạo app trên Spotify for Developers** (tên app, Web API + Web Playback SDK, redirect URI `http://127.0.0.1:3100/api/spotify/callback`), rồi dừng lại chờ tôi gửi Client ID. Không tự tạo hay đoán Client ID.
9. Route Handlers `/api/spotify/login`, `/callback`, `/token`, `/logout` theo luồng Authorization Code with PKCE. Refresh token chỉ nằm trong cookie httpOnly. Thêm `.env.example`.
10. `SpotifyPlayer` cài đặt `MusicPlayer` bằng Web Playback SDK:
    - nạp script khi đã kết nối;
    - chuyển phát sang thiết bị "Nexus";
    - lấy playlist của tôi;
    - nghe `player_state_changed`;
    - xử lý lỗi Premium / xác thực / mạng.
11. Ghi vào README cách chạy dev bằng `http://127.0.0.1:3100` (không dùng `localhost`, vì Spotify không chấp nhận làm redirect URI).

## Ràng buộc (giữ như cũ)
- Trạng thái giao diện đổi bằng class / data-attribute, không bằng inline style.
- Trợ năng:
  - tablist đúng ARIA;
  - công tắc dùng `role="switch"`;
  - đồng hồ dùng `role="timer"`, không đọc mỗi giây (`aria-live="off"`);
  - nút chỉ có icon phải có `aria-label`;
  - tương phản đạt chuẩn ở cả sáng và tối.
- Không đưa secret hay token xuống client, không commit `.env.local`.
- Kiểm tra scope và endpoint Spotify với tài liệu hiện hành; nếu có gì khác với SPEC thì báo tôi.

## Cách làm
0. Đọc SPEC mục 6 và 12, so với code hiện có (đã có trang Relax cũ). Liệt kê file sẽ thêm hoặc sửa, các điểm chưa rõ, rồi **dừng lại chờ tôi duyệt**.
1. Làm giai đoạn A theo thứ tự 1 → 7.
2. Hướng dẫn tạo app Spotify (bước 8) và chờ tôi.
3. Làm giai đoạn B (9 → 11).

Sau mỗi bước:
- chạy `npm run lint` và `npm run build`, không được có lỗi;
- chạy dev và tự kiểm tra ở cả sáng và tối;
- với Pomodoro, thử mẫu Tùy chỉnh 1/1/1/2 phút để xem đủ một vòng: tập trung → nghỉ ngắn → tập trung → nghỉ dài;
- báo ngắn đã làm gì, còn lệch gì so với bản xem trước.

## Git
Nhánh mới `feat/relax-pomodoro-spotify` (tách từ nhánh hiện tại). Mỗi bước một commit, message tiếng Anh ngắn. **Không** thêm `Co-Authored-By` hay trailer nào nhắc tới Claude hoặc Anthropic. Không push, không merge khi chưa hỏi tôi.

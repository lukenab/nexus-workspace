# Nexus

Ứng dụng lập kế hoạch cá nhân bằng tiếng Việt: Kế hoạch (bảng việc), Ghi chú, Thói quen, Học tập (ôn thẻ theo lịch), Relax và Pomodoro, trên nền một thành phố Sài Gòn có chuyển động. Chạy thật ở nexusworkspace.id.vn. Giao diện luôn bằng tiếng Việt, chủ dự án là Luke.

@AGENTS.md

## Công nghệ

- Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, shadcn trên Base UI.
- Zustand (trạng thái màn hình), TanStack Query, Zod (kiểm tra dữ liệu vào).
- Auth.js v5: chỉ đăng nhập Google, phiên JWT.
- Postgres trên Neon, Drizzle ORM, row level security (RLS).
- Cloudflare R2 (tệp tài liệu, hình câu hỏi), Upstash (giới hạn tần suất), Sentry.
- Vercel vùng `sin1`, có đường lùi Docker (`output: "standalone"`).
- Vitest; test CSDL chạy trên PGlite (Postgres bằng WebAssembly), không cần máy chủ.

Next.js ở đây không phải bản bạn quen: `src/proxy.ts` thay cho `middleware.ts`. Đọc `node_modules/next/dist/docs/` trước khi viết code Next.

## Lệnh thường dùng

| Việc | Lệnh |
|---|---|
| Chạy dev (cổng 3100) | `npm run dev`, mở `http://127.0.0.1:3100` (không dùng `localhost`: Spotify chỉ nhận IP loopback) |
| Kiểm kiểu | `npx tsc --noEmit` |
| Lint | `npm run lint` |
| Test | `npm test` |
| Build | `npm run build` |
| Sinh migration | `npm run db:generate` |
| Chạy migration | `npm run db:migrate` (cần `DATABASE_ADMIN_URL`, kết nối bằng owner) |
| Dữ liệu dev | `npm run db:seed` |

CI (`.github/workflows/ci.yml`) chạy đúng bốn bước: lint, tsc, test, build. Cổng 3100 là server dev của chủ dự án, đừng tắt nếu chưa được yêu cầu. Trên Windows, chạy Vitest, tsc và eslint từ PowerShell.

## Cấu trúc

```
src/
  app/(app)/        các trang: today, plan, note, habit, learn, relax, review, archive, settings, admin
  app/api/          Route Handler (mỗi tính năng một thư mục)
  app/login/        màn hình đăng nhập
  components/       một thư mục cho mỗi tính năng (plan-table, notes, learn, habits, relax, shell...) + ui/ (shadcn đã chỉnh)
  db/               schema.ts, repos/* (lớp dữ liệu theo người dùng), with-user.ts, scope.ts, onboarding.ts, test-db.ts
  lib/              luật nghiệp vụ thuần, có test (*.test.ts); lib/api/ là apiRoute, schema Zod, lỗi
  stores/           Zustand, lưu localStorage và gửi thay đổi lên server
  hooks/            hook đồng bộ (use-*-sync) và hook đọc view (use-*-view)
  config/           điều hướng, icon, lựa chọn, chữ giao diện dùng chung
  styles/           tokens.css và CSS riêng của từng tính năng
  auth.ts, proxy.ts đăng nhập Google; cổng chặn mọi route
drizzle/            migration SQL (+ rollback/*.down.sql)
docs/               tài liệu (xem bảng dưới)
```

| Cần tìm | Mở |
|---|---|
| Ghi chú kỹ thuật từng tính năng, quy ước | `docs/structure.md` |
| Backend: từng route, đồng bộ, giới hạn tần suất, CI | `docs/backend.md` |
| CSDL, RLS, cách thêm bảng | `docs/database.md` |
| Kiến trúc tổng thể, bảo mật, triển khai | `docs/architecture.md` |
| Vì sao chọn như vậy | `docs/adr/` |
| Yêu cầu của sản phẩm | `docs/SRS.md` |
| Thiết kế giao diện (nguồn sự thật) | `docs/nexus-handoff/SPEC.md` |
| Đăng nhập, Gmail, Spotify | `docs/auth-setup.md`, `docs/gmail-setup.md`, `docs/spotify.md` |

## Kiến trúc: những ràng buộc không được phá

- **Offline-first.** Store Zustand là bản sao ở trình duyệt, gửi thay đổi lên server (khác biệt, chờ ngắn, gộp ba chiều khi tải lại); server là nguồn sự thật (ADR-006). Id là uuid tạo ở client.
- **Mọi route dữ liệu viết qua `apiRoute()`** (`src/lib/api/route.ts`): chờ yêu cầu thật, kiểm tra `Origin`, `requireUser()`, giới hạn tần suất, chạy trong `withUser()`, lỗi về một dạng chung. Route của chủ dự án dùng `requireOwner()`.
- **Ba lớp khóa dữ liệu người dùng:** (1) `userId` chỉ lấy từ phiên, không từ body, query hay đường dẫn; (2) hàm trong `src/db/repos/*` nhận `userId` ngay sau `db`, lọc theo nó, dòng không phải của mình trả "không tìm thấy"; (3) RLS bật và ép trên mọi bảng cá nhân, mỗi lần gọi qua `withUser()`. App kết nối bằng role `nexus_app`, không bao giờ bằng owner.
- **Xóa mềm.** Việc, ghi chú, thói quen và bộ thẻ có `archived_at` và `deleted_at`; mọi trang đọc qua `live(...)`. Cron `/api/cron/purge-deleted` dọn mỗi ngày.
- **Ngày mới bắt đầu lúc 04:00, múi giờ Asia/Saigon** (`dayKey` trong `lib/streak.ts`); mỗi người có múi giờ riêng (`user_settings.tz`).
- **Người mới bắt đầu với dữ liệu trống**, không có dữ liệu mẫu (trừ khi người dùng tự nhận).
- **Luật nghiệp vụ là hàm thuần** trong `src/lib`, không đọc đồng hồ hay kho lưu trữ, và có test.

## Được làm và nên làm

- Thêm bảng cá nhân thì đủ cả: cột `user_id` trỏ `users`, index bắt đầu bằng `user_id`, ràng buộc duy nhất có `user_id`, thêm vào `USER_TABLES` (`src/db/schema.ts`), migration mới bật và ép RLS cùng policy và quyền (sao theo `drizzle/0001_rls.sql`), migration chạy lại không lỗi, và `drizzle/rollback/<tên>.down.sql`. `src/db/migrations.test.ts` sẽ báo nếu thiếu.
- Viết migration mới cho mỗi thay đổi cấu trúc; tách thêm cột và xóa cột thành hai migration để `drizzle-kit generate` khỏi hỏi.
- Dùng thành phần có sẵn: `MenuSelect`, `Popover`, `Dialog`, `Tabs`, `Switch` trong `components/ui`, và `FieldSelect`/`option-picker` trong bảng kế hoạch. Màu và khoảng cách lấy từ token trong `styles/tokens.css`.
- Trạng thái giao diện đi qua thuộc tính `data-*` (`data-theme`, `data-sidebar`...) và biến thể Tailwind (`dark:`, `collapsed:`, `scenic:`, `compact:`).
- Truy cập: dùng `<button>` thật, vùng chạm ít nhất 44px, `aria-label` cho nút chỉ có icon, tương phản chữ ít nhất 4.5:1, vòng focus nhìn thấy, ARIA đúng cho tab và hộp thoại. Kiểm tra cả giao diện sáng và tối, và cả màn hình điện thoại (dưới 760px).
- Chữ hiển thị cho người dùng là tiếng Việt, ngắn, trang trọng vừa phải, không dài dòng. Nội dung dùng chung đặt trong `src/config/*`.
- Sau mỗi tính năng, thêm hoặc cập nhật mục tương ứng trong `docs/structure.md` (giao diện, hành vi) hoặc `docs/backend.md` (route, dữ liệu).

## Không được làm

- Không dùng `<select>` gốc của trình duyệt (dùng `MenuSelect`); không dùng `style` nội tuyến cho trạng thái giao diện (chỉ cho dữ liệu như ảnh bìa, độ rộng thanh tiến độ).
- Không tin `userId` hay vai trò từ client; không bỏ `withUser()`; không cho app kết nối bằng owner.
- Không sửa migration đã tồn tại.
- Không commit `.env` hoặc `.env.local` (chỉ `.env.example`); không đưa bí mật hoặc token xuống client hoặc vào nhật ký.
- Không làm hoạt ảnh blur hoặc chuyển động theo con trỏ ở màn hình đăng nhập, không làm cảnh nền chuyển động mặc định trên điện thoại (gây giật, xem `docs/structure.md`).
- Không thêm tính năng, thư viện hay lớp trừu tượng ngoài yêu cầu.

## Quy trình làm việc

- Commit theo Conventional Commits bằng tiếng Anh (`feat(plan): ...`, `fix(notes): ...`, `copy(...)`, `docs: ...`), mỗi commit một bước nhỏ, chỉ `git add` đúng file mình sửa.
- Trước khi commit chạy `npx tsc --noEmit`, `npm run lint`, `npm test`; đổi giao diện thì thử cả sáng và tối trên trình duyệt thật (bản build production), cả cửa sổ rộng và điện thoại.
- Sau mỗi việc báo lại bằng tiếng Việt, ngắn gọn: đã làm gì, đã kiểm tra gì, còn gì mở.
- Việc không tầm thường: đưa đề xuất trước, chờ chủ dự án chọn rồi mới làm; khi họ nói "theo đề xuất" thì làm luôn.
- Sau khi chạy thử, đóng các cổng test đã mở (ví dụ 3300, 5544, 443).

## Quy tắc bắt buộc

- **Không push, không merge khi chưa được duyệt.** Cuối báo cáo hỏi có push N commit không.
- **Commit chỉ mang tên chủ dự án:** không thêm dòng `Co-Authored-By`, không nhắc Claude hay Anthropic trong commit hoặc mô tả PR.
- **Không kết nối vào CSDL thật** bằng thông tin trong `.env.local`. Thử bằng PGlite hoặc CSDL cục bộ dựng riêng.
- **Không xóa file khi chưa hỏi.**
- `docs/nexus-handoff/*`, `docs/SRS.md`, `docs/adr/`, `docs/architecture.md`, `docs/diagrams/` do chủ dự án tự viết: không sửa và không đưa vào commit nếu không được yêu cầu.

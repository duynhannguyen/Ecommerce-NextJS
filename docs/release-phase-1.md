# Phát hành giai đoạn 1: đơn hàng và tồn kho

Làm đúng thứ tự từ trên xuống. Lệnh viết cho PowerShell, chạy ở thư mục gốc của project.
Không ghi mật khẩu, khóa hay URL database vào file này, vào commit hay vào chat.

Chọn lúc vắng khách: từ lúc migrate đến lúc bản mới chạy, code cũ vẫn đang phục vụ.

## 1. Sao lưu database

- [ ] Tạo một nhánh Neon từ nhánh đang chạy thật, làm bản sao lưu (Neon Console > Branches > Create branch), hoặc:

  ```powershell
  npx neonctl branches create --project-id <PROJECT_ID> --name backup-truoc-phase-1 --parent <NHANH_THAT>
  ```

## 2. Cấu hình trước khi deploy

- [ ] Trên Vercel (Settings > Environment Variables, môi trường Production), thêm:
  - `STRIPE_WEBHOOK_SECRET`: lấy ở bước tạo webhook bên dưới.
  - `CRON_SECRET`: một chuỗi ngẫu nhiên, ví dụ từ `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
  - `EMAIL_FROM`: địa chỉ thuộc tên miền đã được Resend xác minh.
  - Bật "System Environment Variables", hoặc đặt `NEXT_PUBLIC_SITE_URL`.
- [ ] Trên Stripe (Developers > Webhooks), thêm endpoint `https://<TEN_MIEN>/api/stripe`, sự kiện `payment_intent.succeeded`. Chép signing secret vào `STRIPE_WEBHOOK_SECRET`.
- [ ] Sửa địa chỉ callback OAuth:
  - Google: `https://<TEN_MIEN>/api/auth/callback/google`
  - GitHub: `https://<TEN_MIEN>/api/auth/callback/github`

## 3. Kiểm tra email trùng

- [ ] Chạy trong Neon SQL Editor, trên database thật:

  ```sql
  select lower(email) as email, count(*)
  from "user"
  group by 1
  having count(*) > 1;
  ```

- [ ] Nếu có dòng nào, xem từng tài khoản rồi xử lý trước khi đi tiếp.

## 4. Migrate rồi deploy

- [ ] Migrate database thật:

  ```powershell
  $env:MIGRATE_URL = "<URL_DATABASE_THAT>"
  npm run db:migrate
  ```

- [ ] Deploy ngay sau đó: merge `feat/shop-redesign` vào `main` (Vercel tự deploy). Ghi lại giờ bắt đầu và giờ deploy xong.

## 5. Khóa code cũ và dọn dấu vết

Mỗi bản deploy cũ trên Vercel có link riêng và vẫn dùng database thật. Code cũ cho người lạ lấy mã đặt lại mật khẩu và gọi chức năng quản lý, nên phải khóa các link đó.

- [ ] Trên Vercel (Settings > Deployment Protection), bật bảo vệ cho các link deploy, hoặc xóa hết các bản deploy cũ (Deployments > ... > Delete).
- [ ] Mở thử link của một bản cũ trong cửa sổ ẩn danh: phải bị chặn.
- [ ] Xóa các mã đã phát trước đó, chạy trong Neon SQL Editor:

  ```sql
  delete from "passwordResetToken";
  delete from "email_tokens";
  delete from "twoFactorTokens";
  ```

### Xóa data cache của Vercel

- [ ] Sau khi deploy xong (Settings > Data Cache > Purge Everything), hoặc:

  ```powershell
  npx vercel cache purge --type data
  ```

## 6. Tìm thanh toán lọt giữa lúc deploy

- [ ] Trong Stripe (Payments), lọc các thanh toán thành công trong những giờ deploy.
- [ ] Thanh toán nào không có `metadata.orderId` là do code cũ tạo: đối chiếu với đơn hàng, rồi xử lý đơn đó hoặc hoàn tiền.

## 7. Chuyển đơn cũ

Vẫn trong cửa sổ PowerShell đã đặt `MIGRATE_URL`.

- [ ] Đặt khóa Stripe của cùng môi trường với database:

  ```powershell
  $env:STRIPE_SECRET_KEY = "<STRIPE_SECRET_KEY>"
  ```

- [ ] Xem trước, chưa ghi gì. Kiểm tra dòng `Host:` và `Stripe key:` cùng bảng kế hoạch:

  ```powershell
  npm run orders:migrate-old
  ```

- [ ] Nếu đúng thì ghi:

  ```powershell
  npm run orders:migrate-old -- --apply
  ```

- [ ] Xóa biến khỏi cửa sổ:

  ```powershell
  Remove-Item Env:MIGRATE_URL, Env:STRIPE_SECRET_KEY
  ```

## 8. Đơn cũ đã thanh toán

Đơn cũ không có địa chỉ nhận hàng.

- [ ] Ở trang quản lý đơn hàng, kiểm tra từng đơn "Đã thanh toán" không có địa chỉ.
- [ ] Đơn nào đã giao xong thì chuyển sang "Đang giao" rồi "Hoàn thành".

## 9. Đổi mật khẩu

Bản cũ gửi mã băm mật khẩu của người đánh giá và người mua ra trình duyệt.

- [ ] Đổi mật khẩu của mọi tài khoản admin trước.
- [ ] Nhờ mọi tài khoản có mật khẩu đổi mật khẩu, nhất là người đánh giá bên dưới.
- [ ] Tìm người đã đánh giá sản phẩm 25 và 26:

  ```sql
  select distinct u.email
  from reviews r
  join "user" u on u.id = r."userId"
  where r."productId" in (25, 26);
  ```

- [ ] Nhờ họ đổi mật khẩu (dùng "Quên mật khẩu").

## 10. Thử một thanh toán thật

- [ ] Mua một đơn nhỏ (từ 15.000 ₫) bằng thẻ thật.
- [ ] Đơn chuyển sang "Đã thanh toán", tồn kho giảm đúng.
- [ ] Trong Stripe (Developers > Webhooks), sự kiện của đơn đó nhận phản hồi 200.

## Nếu phải lùi lại

- **Cẩn thận:** code cũ mở lại các lỗ hổng ở bước 5. Chỉ lùi khi khẩn cấp, trong thời gian ngắn. Nếu đã phát hành `fix/security-hotfix`, hãy lùi về bản đó, không lùi xa hơn.
- Lùi code trên Vercel (Deployments > bản trước > Promote) vẫn chạy được, vì migration chỉ thêm cột, index và đổi khóa ngoại.
- Code cũ không biết giữ hàng và không biết các trạng thái đơn mới, nên ưu tiên sửa tiếp trên bản mới.
- Chỉ khôi phục database từ nhánh sao lưu khi dữ liệu bị hỏng: các đơn tạo sau lúc sao lưu sẽ mất.

## Luôn nhớ

- Mỗi khóa Stripe chỉ đi với một database. Bản preview cũng vậy: không dùng khóa thật hay database thật cho preview.

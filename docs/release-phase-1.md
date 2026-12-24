# Phát hành giai đoạn 1, 2 và 3: đơn hàng, tồn kho, SEO và giao diện mới

Làm đúng thứ tự từ trên xuống. Lệnh viết cho PowerShell, chạy ở thư mục gốc của project.
Không ghi mật khẩu, khóa hay URL database vào file này, vào commit hay vào chat.

Chọn lúc vắng khách: từ lúc migrate đến lúc bản mới chạy, code cũ vẫn đang phục vụ.

## 0. Nhánh phát hành sẵn sàng

Làm xong bước này rồi mới đụng tới database.

- [ ] Nhánh `feat/shop-redesign` đã có mọi commit của `main`. Lệnh sau phải in `OK`:

  ```powershell
  git fetch origin; git merge-base --is-ancestor origin/main feat/shop-redesign && "OK"
  ```

  Nếu không in `OK`: merge `origin/main` vào nhánh, sửa xung đột, rồi chạy lại `npm test` và `npm run build`.
- [ ] `npm test` và `npm run build` qua trên máy.
- [ ] Pull request vào `main` không báo xung đột.
- [ ] Bản preview của Vercel: build đọc cột và bảng mới, nên preview chỉ build được với database đã migrate. **Không dùng database thật hay khóa Stripe thật cho preview.** Muốn có preview thì cho môi trường Preview một database riêng đã migrate, khóa Stripe test, và `NEXT_PUBLIC_SITE_URL` (hoặc bật System Environment Variables). Không có thì preview báo lỗi và không ảnh hưởng gì tới web thật.

## 1. Sao lưu database

Nếu bỏ bước này: ghi lại giờ chính xác trước bước 4, và xem Neon của bạn cho khôi phục về quá khứ trong bao lâu (Restore window). Không có thời gian đó thì việc điền dữ liệu, xóa mã và chuyển đơn cũ **không hoàn tác được**.

- [ ] Tạo một nhánh Neon từ nhánh đang chạy thật, làm bản sao lưu (Neon Console > Branches > Create branch), hoặc:

  ```powershell
  npx neonctl branches create --project-id <PROJECT_ID> --name backup-truoc-phase-1 --parent <NHANH_THAT>
  ```

## 2. Cấu hình trước khi deploy

- [ ] Trong môi trường Production của Vercel có đủ: `POSTGRES_URL`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_ID`, `GITHUB_SECRET`, `RESEND_APIKEY`, `UPLOADTHING_SECRET`, `UPLOADTHING_APP_ID`, `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_PUBLISH_KEY`. Hai khóa Stripe phải cùng tài khoản và cùng chế độ (test hoặc live).

Địa chỉ `*.vercel.app` đang dùng còn mang tên cũ của shop. Đặt địa chỉ mới trước khi seed và deploy.

- [ ] Trong Vercel (Settings > Domains), thêm địa chỉ mới. Từ đây `<TEN_MIEN>` là địa chỉ mới đó.
- [ ] Trên Vercel (Settings > Environment Variables, môi trường Production), đặt `NEXT_PUBLIC_SITE_URL` là `https://<TEN_MIEN>`, và thêm:
  - `STRIPE_WEBHOOK_SECRET`: lấy khi tạo webhook ở bước dưới.
  - `CRON_SECRET`: một chuỗi ngẫu nhiên, ví dụ từ `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
  - `EMAIL_FROM`: địa chỉ thuộc tên miền đã được Resend xác minh.
- [ ] Cũng ở đó, tìm `AUTH_URL` và `NEXTAUTH_URL`. Nếu có biến nào, đặt nó là `https://<TEN_MIEN>`. Nếu giữ địa chỉ cũ, đăng nhập Google và GitHub sẽ hỏng ở địa chỉ mới.
- [ ] Google: **thêm** địa chỉ callback mới, giữ địa chỉ cũ. Địa chỉ nằm trong [danh sách của hướng dẫn SEO](huong-dan-seo.md#đổi-sang-domain-riêng-sau-này).
- [ ] GitHub chỉ nhận một địa chỉ callback, nên chưa đổi ở bước này.
- [ ] Stripe: **tạo thêm** webhook cho `https://<TEN_MIEN>/api/stripe`, sự kiện `payment_intent.succeeded`. Giữ webhook cũ (nếu có) cho đến khi bản mới chạy xong.

## 3. Kiểm tra email trùng

- [ ] Chạy trong Neon SQL Editor, trên database thật:

  ```sql
  select lower(email) as email, count(*)
  from "user"
  group by 1
  having count(*) > 1;
  ```

- [ ] Nếu có dòng nào, xem từng tài khoản rồi xử lý trước khi đi tiếp.

## 4. Migrate

- [ ] Đặt URL database thật. Dùng cửa sổ PowerShell này cho đến hết bước 8:

  ```powershell
  $env:MIGRATE_URL = "<URL_DATABASE_THAT>"
  ```

- [ ] Migrate. Kiểm tra dòng `Migrate host:` đúng là database thật:

  ```powershell
  npm run db:migrate
  ```

  Lệnh này chạy các migration 0017, 0018 và 0019. Sau đó kiểm tra bảng `banner` và `category` đã có.

- [ ] Xem mọi mã giảm giá đang bật. Web mới hiện cho khách cả mã dùng cho mọi sản phẩm. Chạy trong Neon SQL Editor:

  ```sql
  select * from "discountCode";
  ```

  Tắt hoặc xóa mã không muốn công khai (nhất là mã giảm 100%) trước khi deploy. Web cũ không xét trạng thái bật/tắt, nên mã đã tắt chỉ bị từ chối sau khi deploy.

## 5. Điền dữ liệu danh mục (bắt buộc trước khi deploy)

Bản mới chỉ hiện sản phẩm có đường dẫn (slug). Bỏ qua bước này thì shop mở ra trống.

- [ ] Xem trước, chưa ghi gì. Kiểm tra dòng `Host:`:

  ```powershell
  npm run catalog:seed
  ```

- [ ] Chủ shop xem và đồng ý hai bảng: bảng sản phẩm (slug, danh mục, tác giả, nhà xuất bản, thương hiệu) và bảng tên phân loại. Đọc cả các dòng sửa tag và dòng cảnh báo.
- [ ] Ghi:

  ```powershell
  npm run catalog:seed -- --apply
  ```

## 6. Deploy

- [ ] Chạy lại bản xem trước `npm run catalog:seed`. Nếu có dòng mới (sản phẩm được tạo bằng bản cũ sau bước 5), xem kỹ rồi chạy với `-- --apply`.
- [ ] Ngay trước khi deploy, xóa data cache của Vercel (Settings > Data Cache > Purge Everything), hoặc:

  ```powershell
  npx vercel cache purge --type data
  ```

  Data cache giữ kết quả đọc database qua các lần deploy. `npm run build` chỉ xóa bản chép trong `.next/cache`, không xóa kho này.
- [ ] Deploy: merge `feat/shop-redesign` vào `main` (Vercel tự deploy). Ghi lại giờ bắt đầu và giờ deploy xong.
- [ ] Ngay khi deploy xong, chạy `npm run catalog:seed` lần nữa. Không được còn thay đổi nào. Nếu còn, xem kỹ rồi ghi, và lưu lại sản phẩm đó một lần trong trang quản lý để trang được làm mới.
- [ ] GitHub: đổi địa chỉ callback sang địa chỉ mới, rồi thử đăng nhập bằng email, Google và GitHub ở địa chỉ mới.
- [ ] Mở `/dashboard/banners`, tạo ít nhất một banner với ảnh tải lên thật, rồi xem trang chủ.
- [ ] Xem nhanh trang chủ, một danh mục, một sản phẩm, giỏ hàng và trang thanh toán, trên điện thoại và ở giao diện tối.
- [ ] Kiểm tra link cũ `/products/{id}`:

  ```powershell
  npm run redirects:check -- https://<TEN_MIEN>
  ```

- [ ] Khi địa chỉ mới chạy ổn, trong Settings > Domains cho địa chỉ cũ chuyển hướng sang địa chỉ mới, mã **308**. Sau đó xóa webhook Stripe cũ (nếu có).

## 7. Xóa các mã đã phát trước đó

- [ ] Chạy trong Neon SQL Editor, trên database thật:

  ```sql
  delete from "passwordResetToken";
  delete from "email_tokens";
  delete from "twoFactorTokens";
  ```

## 8. Chuyển đơn cũ

- [ ] Trong Stripe (Payments), lọc các thanh toán thành công trong những giờ deploy. Thanh toán nào không có `metadata.orderId` là do bản cũ tạo: đối chiếu với đơn hàng, rồi xử lý đơn đó hoặc hoàn tiền.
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

## 9. Đơn cũ đã thanh toán

Đơn cũ không có địa chỉ nhận hàng.

- [ ] Ở trang quản lý đơn hàng, kiểm tra từng đơn "Đã thanh toán" không có địa chỉ.
- [ ] Đơn nào đã giao xong thì chuyển sang "Đang giao" rồi "Hoàn thành".

## 10. Đổi mật khẩu

- [ ] Đổi mật khẩu của mọi tài khoản admin trước.
- [ ] Nhờ mọi tài khoản có mật khẩu đổi mật khẩu (dùng "Quên mật khẩu").

## 11. Thử một thanh toán thật

- [ ] Mua một đơn nhỏ (từ 15.000 ₫) của sản phẩm có số tồn kho, bằng thẻ thật (hoặc thẻ test nếu web dùng khóa test).
- [ ] Đơn chuyển sang "Đã thanh toán", tồn kho giảm đúng.
- [ ] Trong Stripe (Developers > Webhooks), sự kiện của đơn đó nhận phản hồi 200.

## Nếu phải lùi lại

- Lùi code trên Vercel (Deployments > bản trước > Promote) về bản `fix/security-hotfix`, không lùi xa hơn. Bản đó vẫn chạy được, vì migration chỉ thêm (cột, bảng, index, ràng buộc, extension) và đổi quy tắc khóa ngoại.
- Bản trước không biết giữ hàng và không biết các trạng thái đơn mới, nên ưu tiên sửa tiếp trên bản mới.
- Chỉ khôi phục database (từ nhánh sao lưu, hoặc Restore của Neon về giờ đã ghi) khi dữ liệu bị hỏng: các đơn tạo sau lúc sao lưu sẽ mất.

## Luôn nhớ

- Mỗi khóa Stripe chỉ đi với một database. Bản preview cũng vậy: không dùng khóa thật hay database thật cho preview.

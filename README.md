# Tiệm Sách Gấp Trang

**In English:** an online book and stationery shop for Vietnamese customers. It is built with Next.js 14 (App Router), TypeScript, Drizzle, Postgres (Neon), Stripe and next-auth. The server computes every price, stock is held while the customer pays, and search runs inside Postgres without a search service.

Trang bán sách, sổ tay và đồ dùng học tập.

**Bản chạy thử:** `<ĐIỀN_LINK_DEMO>`

## Trang làm được gì

Cho khách:

- Xem sản phẩm theo danh mục, lọc theo tag, khoảng giá và tình trạng còn hàng, sắp xếp theo giá hoặc hàng mới.
- Tìm kiếm có gợi ý khi gõ. Gõ không dấu vẫn ra kết quả.
- Chọn phân loại (màu, mẫu), thêm vào giỏ, dùng mã giảm giá.
- Đăng nhập bằng email, Google hoặc GitHub. Bật xác thực 2 bước qua email.
- Thanh toán bằng thẻ qua Stripe, xem lại đơn của mình.
- Đánh giá sản phẩm, mỗi người một lần cho mỗi sản phẩm.
- Dạo phố 3D ở `/town`: chọn nhân vật, vào từng tiệm, lấy hàng trên kệ. Dùng chung giỏ hàng với shop.
- Mỗi ngày nhặt 5 con hạc giấy và giúp một người hàng xóm, rồi đổi hạc lấy đồ trang trí góc học tập. Hàng đã mua tự có trên kệ. Chia sẻ phòng bằng link.
- Nhận mã giảm giá khi đạt mốc trong phố.

Cho chủ shop:

- Thêm, sửa, ẩn sản phẩm, phân loại và danh mục.
- Theo dõi và sửa tồn kho.
- Quản lý đơn hàng và đổi trạng thái đơn.
- Tạo mã giảm giá, xem thống kê.
- Xem khách ở trong phố 3D bao lâu và có quay lại không. Đặt mức mã thưởng và tắt từng mã đã phát.

## Kiến trúc

```mermaid
flowchart LR
  B[Trình duyệt] --> N[Next.js 14]
  N -->|đọc và ghi| P[(Postgres trên Neon)]
  N -->|tạo và kiểm tra thanh toán| S[Stripe]
  S -->|webhook| N
  C[Vercel Cron] -->|mỗi ngày: nhả đơn quá hạn| N
  N --> R[Resend: email]
  N --> U[UploadThing: ảnh]
```

## Sáu quyết định khó nhất

### 1. Giá do server tính

Trình duyệt chỉ gửi mã phân loại, số lượng và mã giảm giá. Server đọc giá từ database rồi tính. Trình duyệt gửi kèm tổng tiền khách đang thấy, chỉ để làm mức trần: nếu giá mới cao hơn, server không tạo đơn.

Code: [lib/pricing/quote.ts](lib/pricing/quote.ts), [server/orders/load-quote.ts](server/orders/load-quote.ts), [server/orders/place.ts](server/orders/place.ts).

### 2. Giữ hàng và hai người mua món cuối cùng

Đơn được tạo trước khi khách trả tiền và giữ hàng trong 30 phút. Một transaction lưu đơn, trừ kho và giữ lượt mã giảm giá. Lệnh trừ kho chỉ chạy khi còn đủ hàng, và database không cho tồn kho âm. Đơn quá hạn thì server hủy thanh toán ở Stripe trước, rồi mới trả hàng về kho.

Code: [server/orders/place.ts](server/orders/place.ts), [server/orders/release.ts](server/orders/release.ts), [server/tx.ts](server/tx.ts), [scripts/lib/race-last-item.ts](scripts/lib/race-last-item.ts).

### 3. Webhook và gọi lại nhiều lần

Webhook của Stripe và trang cảm ơn cùng gọi một hàm để đánh dấu đơn đã trả tiền. Hàm này chỉ đổi đơn đang chờ, và so số tiền với đơn, nên gọi nhiều lần vẫn cho một kết quả. Khi tạo thanh toán, server gửi idempotency key để Stripe không tạo hai thanh toán cho một đơn.

Code: [server/orders/settle.ts](server/orders/settle.ts), [app/api/stripe/route.ts](app/api/stripe/route.ts), [server/orders/confirmation.ts](server/orders/confirmation.ts).

### 4. Trang tĩnh và cache

Trang chủ, danh mục và sản phẩm là trang tĩnh, làm mới sau 60 giây, và được làm mới ngay khi chủ shop lưu. Next.js 14 giữ kết quả `fetch` rất lâu, mà driver của Neon dùng `fetch`. Vì vậy có ba kết nối: `db` luôn đọc mới, `pageDb` chỉ dùng cho trang tĩnh, và `headerDb` giữ 60 giây cho phần có trên mọi trang. Một test giữ danh sách file được dùng `pageDb` và `headerDb`. Chủ shop quản lý banner trang chủ ở `/dashboard/banners`.

Code: [server/index.ts](server/index.ts), [server/catalog/revalidate.ts](server/catalog/revalidate.ts), [tests/db-cache.test.ts](tests/db-cache.test.ts).

### 5. Tìm kiếm không cần dịch vụ ngoài

Postgres tìm kiếm bằng hai phần mở rộng `unaccent` và `pg_trgm`. Lượt đầu cần đúng mọi từ, không phân biệt dấu. Không có kết quả thì lượt hai chấp nhận từ gõ gần đúng. Tên khớp được xếp trước.

Code: [server/catalog/search.ts](server/catalog/search.ts), [app/api/tim-kiem/route.ts](app/api/tim-kiem/route.ts), [tests/search.test.ts](tests/search.test.ts).

### 6. Phố 3D không làm chậm shop

Phần 3D (three.js) chỉ tải khi khách mở `/town`. Mọi mẫu 3D dựng bằng code, nên không có file mẫu phải tải. Luật chơi là hàm thuần trong `lib/town/`, tách khỏi phần vẽ. Phố tự xếp tiệm và kệ từ danh mục và sản phẩm, và tự chọn mẫu 3D theo tên món. Build thất bại nếu phần 3D quá 350 KB hoặc lọt vào trang chủ.

Code: [lib/town](lib/town), [components/town](components/town), [scripts/check-town-size.mjs](scripts/check-town-size.mjs).

## Chạy trên máy

Cần Node.js 22, một database Postgres trên [Neon](https://neon.tech) (nên dùng một nhánh riêng để thử) và khóa Stripe ở chế độ test.

1. Cài thư viện:

   ```bash
   npm ci
   ```

2. Chép `.env.example` thành `.env.local` rồi điền giá trị.
3. Tạo bảng trong database. Lệnh này cần biến `MIGRATE_URL`. `drizzle.config.ts` cũng đọc `.env.local`, nên biến trong file đó được dùng nếu cửa sổ lệnh chưa đặt. Xem dòng `Migrate host:` mà lệnh in ra, chắc chắn đó là database bạn muốn đổi. PowerShell:

   ```powershell
   $env:MIGRATE_URL = "<URL_DATABASE_THU>"
   npm run db:migrate
   ```

4. Chạy:

   ```bash
   npm run dev
   ```

5. Mở `http://localhost:3000`.

Trang quản lý chỉ mở cho tài khoản có cột `roles` là `admin` trong database.

### Chạy bản production trên máy

`next build` và `next start` ngoài Vercel cần `NEXT_PUBLIC_SITE_URL`, ví dụ `http://localhost:3000`. `next start` còn cần `AUTH_TRUST_HOST=true`. Đặt cả hai trong `.env.local`, rồi:

```bash
npm run build
npm start
```

## Biến môi trường

Mẫu đầy đủ ở [.env.example](.env.example). Không đưa giá trị thật vào git.

| Biến | Dùng để |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Địa chỉ web. Có thể để trống khi `npm run dev` và trên Vercel |
| `AUTH_TRUST_HOST` | Đặt `true` khi chạy `next start` ngoài Vercel |
| `GOOGLE_SITE_VERIFICATION` | Mã xác minh Google Search Console (không bắt buộc) |
| `POSTGRES_URL` | Database của ứng dụng |
| `MIGRATE_URL` | Database cho migrate và script |
| `AUTH_SECRET` | Khóa của next-auth |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Đăng nhập Google |
| `GITHUB_ID`, `GITHUB_SECRET` | Đăng nhập GitHub |
| `RESEND_APIKEY`, `EMAIL_FROM` | Gửi email |
| `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_PUBLISH_KEY` | Thanh toán |
| `STRIPE_WEBHOOK_SECRET` | Kiểm tra chữ ký webhook |
| `UPLOADTHING_SECRET`, `UPLOADTHING_APP_ID` | Tải ảnh |
| `CRON_SECRET` | Bảo vệ đường dẫn cron |

Trên Vercel, bật "System Environment Variables" để web tự biết địa chỉ của mình.

## Test

```bash
npm test
npx tsc --noEmit
npm run lint
```

Test chạy bằng Vitest. Test database dùng PGlite, một Postgres trong bộ nhớ, với đúng các migration của dự án, nên không đụng tới database thật.

## Script

| Lệnh | Việc làm | Cần |
|---|---|---|
| `npm run db:generate` | Tạo file migration từ `server/schema.ts` | |
| `npm run db:migrate` | Chạy migration | `MIGRATE_URL` |
| `npm run catalog:seed` | Điền slug, danh mục, tác giả, tên phân loại cho dữ liệu cũ của shop. Chỉ dùng cho lần phát hành đầu: chạy lại sau đó sẽ điền lại những ô chủ shop đã xóa trống. Chỉ xem trước, thêm `-- --apply` để ghi | `MIGRATE_URL` |
| `npm run orders:migrate-old` | Chuyển đơn cũ sang trạng thái mới. Chỉ xem trước, thêm `-- --apply` để ghi | `MIGRATE_URL`, `STRIPE_SECRET_KEY` |
| `npm run redirects:check -- <url> [file]` | Kiểm tra link cũ `/products/{id}` chuyển đúng sang trang mới. Chỉ đọc | `MIGRATE_URL`, hoặc file danh sách id |
| `npm run stock:race` | Cho 10 người mua món cuối cùng. Có ghi dữ liệu, chỉ chạy trên database thử | `POSTGRES_URL` của database thử, và file `.env` để script biết database thật |

Các script không tự đọc file `.env.local` (riêng `db:migrate` thì có, xem phần "Chạy trên máy"). Đặt biến trong cửa sổ lệnh trước khi chạy.

File danh sách id của `redirects:check` có mỗi dòng một id, có thể thêm tên phân loại sau dấu cách.

## Tài liệu

- [Hướng dẫn đưa shop lên Google và Bing](docs/huong-dan-seo.md)
- [Thiết kế của phố 3D](docs/superpowers/specs/2026-12-31-paper-town-3d-design.md). Đã xong cả bốn giai đoạn.
- [Phát hành phố 3D](docs/release-town.md)
- [Thiết kế của đợt làm lại](docs/superpowers/specs/2026-12-22-shop-redesign-design.md). Một số phần trong đó chưa làm.

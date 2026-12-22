# Thiết kế: Tiệm Sách Gấp Trang, dựng lại quanh sản phẩm

- **Ngày:** 2026-12-22
- **Trạng thái:** chủ shop đã duyệt ngày 2026-12-22, kèm yêu cầu bỏ tên và domain Shop&Go
- **Bản phác trang chủ:** `2026-12-22-shop-home-mockup.html` (cùng thư mục). Giá sale, số suất và "Còn 3 cuốn" trong bản phác là số minh họa.

Ký hiệu: **[Bạn]** là điều chủ shop đã nói hoặc chọn. **[Đề xuất]** là quyết định của người thiết kế, chủ shop có thể đổi khi duyệt.

## 0. Tên và domain

- **[Bạn]** Bỏ tên Shop&Go và domain `shopandgo.online`. Tên mới phải cho thấy đây là tiệm sách.
- **[Đề xuất]** Tên đầy đủ: **Tiệm Sách Gấp Trang**. Tên trên logo: **Gấp Trang**. Câu giới thiệu: "Sách, sổ tay và đồ dùng học tập".
- Lý do: "tiệm sách" nói rõ ngành hàng, và góc trang gấp lại là hình ảnh ai đọc sách cũng quen. Tìm ngày 2026-12-22 chưa thấy tiệm sách nào dùng tên này. Chưa kiểm tra nhãn hiệu đã đăng ký.
- Logo: trang giấy có góc gấp, kèm chữ Baloo 2. Khi rê chuột, góc trang gập thêm một chút.
- Tên nằm ở một chỗ trong code (`lib/site.ts`), nên đổi tên chỉ sửa một file.
- **Địa chỉ web:** `NEXT_PUBLIC_SITE_URL` nếu có domain riêng, nếu không thì dùng địa chỉ `*.vercel.app` của project. Mua domain sau chỉ cần đổi biến này.
- **Email:** Resend chỉ gửi được cho khách khi shop có domain riêng đã xác minh. Địa chỉ gửi là biến `EMAIL_FROM`. **[Bạn]** Đăng ký bằng email và quên mật khẩu vẫn hiện, vì chủ shop sẽ sớm nối domain gửi email. Khi gửi lỗi, web báo rõ là chưa gửi được, không báo thành công giả.

## 1. Mục đích

- **[Bạn]** UI và animation đẹp hơn, đúng chất một trang bán hàng.
- **[Bạn]** Google và công cụ AI đọc được thông tin sản phẩm và có cơ hội xếp shop lên cao.
- **[Bạn]** Gỡ hẳn Algolia.
- **[Bạn]** Bổ sung chức năng còn thiếu: flash sale, tồn kho, khu vực banner.

Shop hiện có 12 sản phẩm và 21 phân loại: sách tâm lí và kĩ năng, sổ, bút, kéo.

### Xong nghĩa là gì

1. Mỗi sản phẩm có đúng một trang, một URL đọc được, và một thẻ trong danh sách.
2. Google Rich Results Test đọc được sản phẩm, giá và tình trạng hàng, không có lỗi.
3. Khách không thể tự đổi giá, không thể mua quá tồn kho, không thể mua quá số suất flash sale.
4. Mọi đơn đã trả tiền đều có trong database, kể cả khi khách đóng trình duyệt ngay sau khi trả.
5. Admin tự tạo flash sale, banner và sửa tồn kho mà không cần sửa code.
6. Trang chủ và trang sản phẩm đạt Lighthouse mobile: SEO ≥ 95, Accessibility ≥ 95, Performance ≥ 85.

### Không làm trong đợt này

- Không cam kết thứ hạng trên Google hay AI. Không ai bảo đảm được việc này.
- Không có `llms.txt`. Google không dùng file này.
- Không có blog hoặc bài viết (cách C), chatbot, danh sách yêu thích.
- Không có COD, MoMo, VNPay. Thanh toán vẫn chỉ qua Stripe.
- Không có phí giao hàng tự tính, không tích hợp đơn vị vận chuyển.
- Không có feed Google Merchant Center.

### Điều sẽ làm dự án thất bại

- Số liệu giả: đồng hồ đếm ngược tự đặt lại, "đã bán" bịa, giá gốc bịa.
- Animation làm chậm việc mua hàng.
- Mất hoặc hỏng dữ liệu sản phẩm và 25 đơn hàng hiện có.

## 2. Các cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| A. Vá trên cấu trúc cũ | Nhanh, ít rủi ro | Mỗi màu vẫn là một trang gần giống nhau |
| **B. Dựng lại quanh sản phẩm** ✔ | Một trang rõ ràng cho mỗi sản phẩm; UI chỉ làm một lần | Phải đổi database và chuyển hướng link cũ |
| C. B và bài viết | Có cơ hội với câu hỏi chung | Cần người viết bài đều đặn |

**[Bạn]** chọn B, với giao diện "Góc học tập vui". C có thể thêm sau trên nền của B.

## 3. Ràng buộc

- Giữ Next.js 14 App Router, Tailwind, shadcn, framer-motion, Drizzle, Neon, Stripe, next-auth. Nâng Next.js 14.2.4 lên bản vá 14.2.x mới nhất.
- `db` dùng `drizzle-orm/neon-http`. Driver này **không** có transaction tương tác. Phần giữ hàng cần tính nguyên tử (xem 5.3). `server/actions/new-password.ts` đã có mẫu transaction qua `Pool` của `drizzle-orm/neon-serverless`.
- Vercel Hobby chỉ cho cron chạy **một lần mỗi ngày**. Gói Vercel của shop chưa rõ, nên thiết kế không phụ thuộc cron chạy dày.
- `POSTGRES_URL` trong `.env` có thể là database thật. Mọi migration phải chạy trên nhánh Neon riêng trước. Chỉ chạy trên database thật khi chủ shop đồng ý.
- Migration chỉ thêm cột và bảng, không xóa cột. Code cũ phải đọc được database mới. Script đổi trạng thái đơn chạy **sau khi** code mới đã lên, và chạy lại được nhiều lần.
- `drizzle.config.ts` đọc `.env.local`, nhưng máy chỉ có `.env`. Sửa cho khớp.
- **[Bạn]** Dùng Claude Sonnet 5.6, mức medium, để viết code.

## 4. Bốn giai đoạn

Mỗi giai đoạn có plan riêng, chạy được và đưa lên web được. Làm lần lượt.

| | Giai đoạn | Kết quả |
|---|---|---|
| 1 | An toàn, đơn hàng, tồn kho | Bán hàng đúng giá, đúng số lượng, không mất đơn |
| 2 | Cấu trúc sản phẩm, tìm kiếm, SEO | URL mới, danh mục, máy đọc được sản phẩm |
| 3 | Giao diện "Góc học tập vui" và banner | Bộ mặt mới |
| 4 | Flash sale | Khuyến mãi có giờ và có suất thật |

## 5. Giai đoạn 1: An toàn, đơn hàng, tồn kho

### 5.1 Quyền

- Một safe-action client `adminAction` kiểm tra `role === "admin"`, và một `userAction` kiểm tra đăng nhập. Mọi action hiện có phải dùng đúng một trong hai, trừ các action đăng nhập, đăng ký, xác minh email và quên mật khẩu.
- Các action đang thiếu kiểm tra: `create-product`, `create-variant`, `delete-product`, `delete-variant`, `add-discount-code`, `delete-code`, `toggle-active-code`.
- Các trang dashboard dành cho admin chuyển hướng người không phải admin ở server.
- UploadThing: `variantUploader` cần admin, `avatarUploader` cần đăng nhập. Hiện ai cũng tải file lên được.
- **Token đăng nhập:** `server/actions/tokens.ts` có `"use server"`, nên các hàm đọc token đặt lại mật khẩu và token 2 bước theo email có thể gọi được từ trình duyệt. Người lạ có thể lấy token của admin. Chuyển các hàm này sang module chỉ chạy ở server; chỉ để lại những action trình duyệt thật sự cần.
- **Xác minh email:** link hiện chỉ có `?email=`, nên ai cũng xác minh được email của người khác. Link phải mang token ngẫu nhiên và server tìm theo token. Đây cũng là lý do phải tắt `allowDangerousEmailAccountLinking`, trừ khi email của cả hai bên đã được xác minh.
- **Email đặt lại mật khẩu** gửi từ `onboarding@resend.dev` (địa chỉ thử của Resend) và ký tên "Buyme". Cả ba email dùng `EMAIL_FROM` và tên shop mới (mục 0).

### 5.2 Báo giá ở server

Hàm `quoteCart(lines, couponCode, now)` là nơi **duy nhất** tính tiền. Giỏ hàng và thanh toán đều dùng kết quả của nó.

- Vào: `{ variantId, quantity }[]` và mã giảm giá. Không nhận giá từ trình duyệt.
- Ra: từng dòng (tên, ảnh, đơn giá, giá gốc, số lượng tối đa, lỗi nếu có), tiền giảm, tổng.
- Mọi số tiền là số nguyên VND. Làm tròn xuống tới đồng.
- Quy tắc coupon giữ như hiện nay: giảm % theo dòng hợp lệ; giảm cố định cho mọi sản phẩm trừ một lần trên đơn; giảm cố định cho sản phẩm chọn riêng trừ một lần trên mỗi dòng. Không dòng nào âm.
- Phải kiểm tra thêm `isActive`. Code hiện nay bỏ qua cờ này, nên coupon đã tắt vẫn dùng được.
- Lượt dùng coupon được giữ khi tạo đơn và trả lại khi đơn hết hạn hoặc bị hủy, giống tồn kho. Nếu không, nhiều đơn chờ có thể cùng dùng một coupon chỉ có 1 lượt.
- Dòng flash sale không nhận coupon. **[Đề xuất]**
- Tổng dưới 15.000 ₫ thì không cho thanh toán và nói rõ lý do. Stripe có mức tối thiểu, ví dụ 0,50 USD nếu tài khoản nhận tiền bằng USD, nên một cây bút chì 8.500 ₫ có thể bị từ chối. Mức này là một hằng số. **[Đề xuất]**

### 5.3 Luồng đơn hàng mới

Hiện nay trình duyệt tạo đơn **sau khi** Stripe đã nhận tiền. Nếu khách đóng tab đúng lúc đó, shop có tiền mà không có đơn. Luồng mới tạo đơn trước:

```
Khách bấm "Đặt hàng"
  → server tính giá, giữ hàng, tạo đơn "awaiting_payment" (hạn 30 phút)
  → server tạo PaymentIntent, metadata có orderId
  → Stripe xác nhận thanh toán
  → webhook hoặc trang cảm ơn gọi markOrderPaid(orderId)
```

Trình duyệt gửi kèm tổng tiền khách đang thấy. Nếu giá mới cao hơn, server không tạo đơn mà trả về báo giá mới để khách xem lại. Khách không bao giờ trả nhiều hơn số đã thấy.

Trạng thái đơn:

| Mã | Hiện cho khách | Chuyển tiếp sang |
|---|---|---|
| `awaiting_payment` | Chờ thanh toán | `paid`, `expired`, `cancelled` |
| `paid` | Đã thanh toán | `shipping`, `cancelled` |
| `shipping` | Đang giao | `completed`, `cancelled` |
| `completed` | Hoàn thành | không |
| `expired` | Hết hạn | không |
| `cancelled` | Đã hủy | không |

- Đơn cũ: `succeeded` đổi thành `paid`. `pending` cũ (5 đơn, đều có PaymentIntent) phải hỏi trạng thái thật ở Stripe bằng script, rồi thành `paid` hoặc `expired`. Script in kết quả trước, chỉ ghi khi có cờ `--apply`. Đơn cũ không trừ tồn kho, nên hủy đơn cũ không cộng lại kho.
- **Giữ hàng:** trừ `stock` ngay khi tạo đơn. Mỗi đơn ghi lại nó có đang giữ hàng hay không. Tạo đơn, thêm các dòng, trừ kho và giữ lượt coupon phải cùng thành công hoặc cùng thất bại. `CHECK (stock IS NULL OR stock >= 0)` là chốt cuối. Builder chọn `db.batch` hoặc driver có transaction.
- **Nhả hàng:** `releaseExpiredOrders()` tìm đơn quá hạn, hủy PaymentIntent ở Stripe **trước**, rồi mới cộng lại kho và đặt `expired`. Nếu Stripe báo đã trả tiền thì gọi `markOrderPaid`. Hàm chạy ở đầu mỗi lần thanh toán, khi trang sản phẩm hỏi tồn kho mới, và một lần mỗi ngày bằng cron.
- `markOrderPaid` chạy nhiều lần vẫn cho một kết quả: chỉ đổi từ `awaiting_payment`. Webhook và trang cảm ơn cùng gọi hàm này. Trang cảm ơn hỏi Stripe trực tiếp, nên đơn vẫn đúng khi webhook đến chậm hoặc chưa cấu hình.
- **Mỗi khách có tối đa một đơn đang chờ.** Cùng các dòng, số lượng, coupon và địa chỉ, và đơn cũ không đắt hơn tổng tiền khách đang thấy, thì dùng lại đơn đó. Nếu khác thì hủy PaymentIntent cũ, nhả hàng, đặt đơn cũ là `cancelled`, rồi tạo đơn mới. Vì vậy khách không bị chính đơn cũ của mình báo hết hàng.
- Admin hủy đơn `paid` hoặc `shipping` thì kho được cộng lại. Hoàn tiền làm tay trên Stripe; giao diện nhắc điều này. **[Đề xuất]**
- Mỗi dòng đơn lưu `unitPrice`, `title`, `variantName` tại lúc mua. Hiện trang đơn hàng lấy giá hiện tại của sản phẩm, nên giá cũ sẽ sai khi shop đổi giá.
- Đơn lưu tên, số điện thoại và địa chỉ giao hàng. Hiện địa chỉ chỉ có trong Stripe.

### 5.4 Trang thanh toán

- Trang riêng `/thanh-toan`, cần đăng nhập như hiện nay. Giỏ hàng vẫn là ngăn kéo. **[Đề xuất]**
- `return_url` lấy từ domain thật, tới `/thanh-toan/hoan-tat`. Hiện code trỏ tới `localhost:3000`.
- Giỏ hàng trong trình duyệt chỉ lưu `variantId` và `quantity`. `cartOpen` và bước thanh toán không lưu nữa, nên giỏ không tự mở. Đổi version của store để bỏ dữ liệu cũ một cách an toàn.

### 5.5 Tồn kho

- `productVariants.stock` là số nguyên, có thể trống. **Trống nghĩa là chưa theo dõi và vẫn bán được.** Vì vậy shop không bị "hết hàng" toàn bộ sau migration.
- Admin sửa số tồn trong form phân loại và sửa nhanh ngay trên bảng sản phẩm.
- Bảng sản phẩm có bộ lọc "Sắp hết" (≤ 5) và "Hết hàng".
- Hiển thị cho khách: trên 5 hoặc trống → "Còn hàng"; 1 đến 5 → "Còn N"; 0 → "Hết hàng" và nút mua bị khóa. Phân loại hết hàng vẫn hiện, có gạch chéo.
- Trang sản phẩm lấy tồn kho mới từ server khi mở, vì trang được cache 60 giây.
- Thêm `hidden` cho cả `product` và `productVariants` trong giai đoạn 1, kèm nút ẩn và hiện trong dashboard. Trang bán hàng bỏ qua mục ẩn. Phân loại hoặc sản phẩm đã có đơn thì không xóa được, chỉ ẩn được. Hiện khi xóa sản phẩm, các dòng đơn liên quan cũng bị xóa theo.

### 5.6 Quản lý đơn hàng cho admin **[Đề xuất]**

Hiện admin chỉ thấy đơn của chính mình, nên không biết phải giao gì cho ai. Thêm `/dashboard/manage-orders`: danh sách mọi đơn, lọc theo trạng thái, xem chi tiết và địa chỉ, đổi trạng thái theo bảng ở 5.3.

## 6. Giai đoạn 2: Cấu trúc sản phẩm, tìm kiếm, SEO

### 6.1 Dữ liệu mới

- Bảng `category`: `name`, `slug`, `description`, `color`, `image`, `order`.
- `product` thêm: `slug` (duy nhất), `categoryId`, `author`, `publisher`, `brand`, `gtin`, `updated`. Tất cả thông tin mô tả có thể trống. Trống thì không hiện và không đưa vào dữ liệu có cấu trúc.
- `productVariants` thêm `label`, tên ngắn để hiện cho khách. Tên hiện nay lặp lại tên sản phẩm, ví dụ "Sổ Lò Xo Chic Kit B5 - Foldermate 42719 - Màu Hồng" thành "Màu Hồng". Script đề xuất 21 tên ngắn, in ra cho chủ shop xem, rồi mới ghi. `productType` giữ nguyên. `label` trống thì dùng `productType`.
- Form sản phẩm có thêm danh mục (bắt buộc), slug, tác giả, nhà xuất bản, thương hiệu, GTIN. Form phân loại có thêm `label`.
- `/dashboard/categories`: tạo, sửa, đổi thứ tự, chọn màu và ảnh. Danh mục còn sản phẩm thì không xóa được.
- Slug tạo từ tên, bỏ dấu, `đ` thành `d`. Trùng thì thêm số. Đổi tên sản phẩm không tự đổi slug.

Danh mục ban đầu **[Đề xuất]**:

| Danh mục | Slug | Sản phẩm (id) |
|---|---|---|
| Sách | `sach` | 25, 26, 27, 34, 35, 36 |
| Sổ tay | `so-tay` | 30, 31 |
| Bút viết | `but-viet` | 28, 29, 33 |
| Dụng cụ học tập | `dung-cu-hoc-tap` | 32 |

Tác giả và nhà xuất bản hiện nằm lẫn trong tag, ví dụ "Rosie Nguyễn" và "NXB Hội Nhà Văn". Script seed điền các giá trị này từ tag. Giá trị nào không chắc thì để trống và in ra cho chủ shop. Tag vẫn giữ để lọc trong danh mục; chuẩn hóa khoảng trắng và tab thừa.

### 6.2 URL

| Trang | URL |
|---|---|
| Sản phẩm | `/san-pham/[slug]` |
| Phân loại đang chọn | `/san-pham/[slug]?phan-loai=[variantId]` |
| Danh mục | `/danh-muc/[slug]` |
| Tìm kiếm | `/tim-kiem?q=` |
| Flash sale (giai đoạn 4) | `/flash-sale` |

- `/products/[variantId]` chuyển hướng vĩnh viễn (308) tới sản phẩm và phân loại đúng. Không tìm thấy thì 404.
- Canonical của mọi phân loại là `/san-pham/[slug]`.
- Khi chọn phân loại, ảnh, tên, tồn kho và URL đổi tại chỗ. Không tải lại trang.
- Sản phẩm ẩn trả về 404 và ra khỏi sitemap.

### 6.3 Tìm kiếm thay Algolia

- Gỡ `components/products/algolia.tsx`, `lib/algolia-client.ts`, các lệnh gọi trong `create-variant` và `delete-variant`, cùng 4 package. Gỡ luôn `@clerk/nextjs`, `bg`, `next-cloudinary` nếu kiểm tra lại vẫn không có nơi dùng.
- Dùng `unaccent` và `pg_trgm` của Postgres. Neon có sẵn cả hai. Gõ "so capybara" phải ra "Sổ Lò Xo Capybara".
- Tìm trong tên, tác giả, thương hiệu, tag và tên phân loại. Tên khớp xếp trước.
- Gợi ý tối đa 6 sản phẩm khi gõ, chờ 200 ms. Dùng được bằng phím mũi tên, Enter, Escape. Enter khi chưa chọn gợi ý thì mở trang tìm kiếm.
- Không có kết quả thì hiện danh mục và sản phẩm mới.

### 6.4 Danh mục

Lọc theo tag, "Còn hàng", và khoảng giá. Sắp xếp: mới nhất, giá tăng, giá giảm. Bộ lọc nằm trong URL. URL có bộ lọc có canonical về danh mục gốc.

### 6.5 SEO và AI

- **Trang tĩnh:** `Nav` gọi `auth()` trong root layout, nên mọi trang hiện render lại ở mỗi lượt xem. Chuyển phần tài khoản sang client để trang chủ, danh mục và sản phẩm được cache.
- **Metadata:** title, description, canonical, Open Graph và ảnh chia sẻ riêng cho từng trang. Mô tả lấy từ mô tả sản phẩm, bỏ thẻ HTML.
- **JSON-LD:** `ProductGroup` khi có nhiều phân loại, `Product` khi có một. Có giá, `priceCurrency: VND`, tình trạng hàng, ảnh, SKU, tác giả hoặc thương hiệu, GTIN nếu có. `BreadcrumbList` cho danh mục và sản phẩm. `Organization` và `WebSite` cho trang chủ. `aggregateRating` chỉ có khi có đánh giá thật.
- **Khối "Thông tin sản phẩm":** bảng chữ thật trong HTML: tác giả, nhà xuất bản, thương hiệu, các phân loại, giá, tình trạng.
- **Sitemap** từ database. **Robots** cho phép mọi bot, kể cả `OAI-SearchBot` và `GPTBot`, và chặn `/dashboard`, `/auth`, `/api`, `/thanh-toan`. `/tim-kiem` dùng `noindex`.
- Khi admin lưu sản phẩm, tồn kho hoặc banner, trang liên quan được làm mới ngay.
- `lang="vi"`, một `h1` mỗi trang, alt ảnh là tên sản phẩm và phân loại.
- Địa chỉ web lấy theo mục 0. Bản production không tìm được địa chỉ nào thì build phải báo lỗi, không dùng `localhost`.
- Đánh giá lấy `productId` từ server, không từ query. Hiện form gửi `0` khi URL không có query.
- Chủ shop phải tự làm: thêm domain vào Google Search Console và Bing Webmaster Tools, rồi gửi sitemap. Bàn giao kèm hướng dẫn từng bước.

### 6.6 Ngôn ngữ

Toàn bộ chữ trên trang bán hàng, đăng nhập, email và dashboard là tiếng Việt, xưng "bạn". URL dashboard giữ nguyên. Tiền có dạng `26.000 ₫`. Giờ theo `Asia/Ho_Chi_Minh`.

## 7. Giai đoạn 3: Giao diện "Góc học tập vui" và banner

### 7.1 Hệ thống nhìn

| Vai trò | Giá trị |
|---|---|
| Hành động chính, logo | Xanh `#2453E6` |
| Nhấn, giỏ hàng | Vàng `#FFD640` |
| Chữ, khối flash sale | Xanh đậm `#17255A` |
| Nền ô và thẻ | Hồng `#FFC4D3`, bạc hà `#BDEED4`, trời `#C5E2FF`, bơ `#FFE9A3` |
| Giá sale | Đỏ `#C8261A` |
| Font tiêu đề, giá | Baloo 2 |
| Font nội dung | Be Vietnam Pro |
| Bo góc | Ô 20px, nút bo tròn hết, ảnh bìa 6px |

- Font qua `next/font` với subset `vietnamese`.
- Màu nằm trong token ở `globals.css`. Ba biến `--foreground-rgb`, `--background-start-rgb`, `--background-end-rgb` không được định nghĩa, nên phải bỏ. Đây là lý do màu nền hiện nay sai.
- Màu nền thẻ sản phẩm lấy theo danh mục.
- Dark mode vẫn có: nền xanh đêm, các ô giữ màu tươi với chữ đậm. Mặc định theo máy. Nút đổi có cho cả khách chưa đăng nhập.
- Icon dùng `lucide-react`. Không dùng emoji làm icon.

### 7.2 Trang chủ, từ trên xuống

1. **Header dính:** logo, ô tìm kiếm lớn, tài khoản, giỏ hàng (số là tổng số lượng). Danh mục nằm hàng dưới. Mobile: tìm kiếm luôn thấy, danh mục vuốt ngang.
2. **Banner và 4 ô danh mục** (7.3). Bốn ô là 4 danh mục đầu theo thứ tự admin đặt. Danh mục khác vẫn có ở header và kệ. Có ít hơn 4 thì banner rộng ra.
3. **Flash sale:** chỉ hiện khi có đợt đang chạy hoặc sắp chạy trong 24 giờ. Không có thì khối biến mất hẳn.
4. **Mới lên kệ:** 8 sản phẩm.
5. **Kệ theo danh mục:** mỗi danh mục một hàng, tối đa 4 sản phẩm, có "Xem tất cả". Danh mục dưới 2 sản phẩm thì không có kệ.
6. **Footer:** danh mục, tài khoản, thông tin shop. Link Giao hàng, Đổi trả và Liên hệ chỉ hiện khi đã có nội dung thật.

### 7.3 Khu vực banner

**Vị trí:** ô xanh lớn ở đầu trang chủ, cạnh 4 ô danh mục. **[Bạn]** để người thiết kế chọn. Lý do: khách thấy đầu tiên, nhưng vẫn thấy ngay danh mục, khác với banner tràn ngang đẩy mọi thứ xuống.

- Tối đa 5 banner chạy cùng lúc. Mỗi banner 6 giây.
- Dừng khi rê chuột, khi focus bằng phím, hoặc khi bấm nút tạm dừng. Vuốt được trên mobile. Không tự chạy khi máy bật "giảm chuyển động".
- Không có banner nào thì ô hiện sản phẩm mới nhất.
- Banner đầu tiên tải ưu tiên vì nó là phần lớn nhất trên màn hình.

`/dashboard/banners` cho admin tạo, sửa, bật tắt, xóa và đổi thứ tự:

```
Kiểu:      (●) Chữ và ảnh sản phẩm    ( ) Ảnh thiết kế sẵn
Tiêu đề:   [ Sổ Capybara đã lên kệ        ]  tối đa 40 ký tự
Nút:       [ Chọn mẫu ]   Link: [ /san-pham/so-lo-xo-capybara… ]
Ảnh:       [ Tải lên ]    Màu nền: ● ● ● ● ●
Chạy từ:   [ trống = ngay ]  đến: [ trống = không hết hạn ]
[ xem trước desktop ]  [ xem trước mobile ]            [ Lưu ]
```

- "Chữ và ảnh": chữ là HTML thật, nên Google và AI đọc được. Đây là kiểu mặc định.
- "Ảnh thiết kế sẵn": bắt buộc có mô tả ảnh. Ảnh mobile là tùy chọn. Form ghi rõ kích thước nên dùng.
- Link chỉ nhận đường dẫn trong shop hoặc `https://`.

### 7.4 Thẻ và trang sản phẩm

- Thẻ: ảnh trên nền màu, tên tối đa 2 dòng, phân loại đang chọn, chấm màu khi có từ 2 phân loại (tối đa 5, rồi "+N"), giá, nút "Thêm vào giỏ". Chọn chấm màu đổi ảnh trên thẻ.
- Chấm màu không hợp với phân loại như "Mẫu 1". Trên trang sản phẩm, mỗi phân loại là nút có **ảnh nhỏ và tên**.
- Trang sản phẩm: ảnh theo tỉ lệ thật, không còn khung ngang có khoảng trống. Bên cạnh là tên, đánh giá, giá, phân loại, số lượng, nút mua, tồn kho, coupon áp dụng được. Bên dưới là thông tin sản phẩm, mô tả, đánh giá, sản phẩm cùng danh mục.
- Mobile có thanh mua dính ở đáy khi nút chính ra khỏi màn hình.
- Chưa có đánh giá thì ghi "Chưa có đánh giá", không hiện "0.0 stars". Chọn sao dùng được bằng bàn phím.

### 7.5 Giỏ hàng

Ngăn kéo bên phải trên desktop, từ dưới lên trên mobile. Mỗi món là một hàng, không còn bảng tràn ngang. Có nút − và +, nút xóa, và "Hoàn tác" trong 5 giây. Thêm vào giỏ **không** tự mở ngăn kéo.

### 7.6 Animation

| Khi nào | Chuyển động | Thời gian |
|---|---|---|
| Thêm vào giỏ | Ảnh bay theo đường cong vào giỏ, số trên giỏ nảy | 620 ms |
| Rê chuột vào thẻ | Ảnh nghiêng 5° và to 7%, nảy nhẹ | 450 ms |
| Đổi phân loại | Ảnh mờ dần sang ảnh mới | 220 ms |
| Đổi banner | Chữ trượt vào, ảnh nghiêng về vị trí | 500 ms |
| Ngăn kéo giỏ | Trượt, hàng bị xóa thu lại | 300 ms |
| Đồng hồ sale | Chỉ chữ số vừa đổi mới lật | 250 ms |
| Đặt hàng xong | Lottie có sẵn, một lần | có sẵn |

- Chỉ dùng `transform` và `opacity`, trừ khi một hàng thu lại.
- Không chặn thao tác: khách bấm tiếp được khi animation đang chạy.
- "Giảm chuyển động": bỏ bay, trượt, nghiêng; chỉ đổi trạng thái.
- Không có hiệu ứng hiện dần khi cuộn cho danh sách sản phẩm. Nó làm khách phải chờ.

### 7.7 Dashboard

Dùng chung font, màu và token mới. Bố cục cũ giữ nguyên, thêm mục Đơn hàng, Banner, Flash sale, Danh mục vào menu. Màn hình hẹp vẫn dùng được.

## 8. Giai đoạn 4: Flash sale

### 8.1 Quy tắc

- Một đợt có tên, giờ bắt đầu, giờ kết thúc, bật hoặc tắt, và danh sách sản phẩm.
- Mỗi sản phẩm trong đợt có **giá sale** và **số suất**. Số suất trống nghĩa là không giới hạn. Giá và suất tính cho cả sản phẩm, dùng chung cho mọi phân loại.
- Giá sale phải lớn hơn 0 và thấp hơn giá gốc.
- Một sản phẩm không được nằm trong hai đợt có giờ chồng nhau. Hệ thống từ chối khi lưu và nói rõ đợt nào bị trùng.
- Khi đợt đang chạy: được sửa giờ kết thúc, tăng suất, hoặc tắt đợt. Không được sửa giá sale hay giảm suất dưới số đã bán.
- Suất được giữ và nhả **cùng lúc** với tồn kho ở 5.3, theo cùng quy tắc nguyên tử.
- Hết suất thì sản phẩm về giá gốc và ghi "Đã hết suất".
- Khách muốn mua nhiều hơn số suất còn lại thì được báo "Chỉ còn N suất giá sale" và giảm số lượng. Không trộn hai giá trong một dòng.
- Giờ của server quyết định giá. Đơn tạo lúc sale còn chạy giữ giá đó trong 30 phút chờ trả tiền.
- Hủy đơn khi đợt còn chạy thì trả lại suất.

### 8.2 Hiển thị

- Trang chủ: khối xanh đậm có đồng hồ và tối đa 6 sản phẩm. `/flash-sale`: đợt đang chạy và sắp chạy.
- Thẻ và trang sản phẩm: giá sale, giá gốc gạch ngang, đồng hồ trên trang sản phẩm. Thanh "Còn 6/20 suất" chỉ hiện khi có giới hạn, và dùng số thật.
- Trang gửi kèm giờ bắt đầu và kết thúc, nên giá tự đổi đúng lúc dù trang được cache. Đồng hồ hiệu chỉnh theo giờ server.
- Giá trong giỏ thay đổi thì dòng đó báo "Giá vừa đổi từ X thành Y" trước khi khách trả tiền.
- JSON-LD dùng giá sale và `priceValidUntil` là giờ kết thúc.

`/dashboard/flash-sales` cho admin tạo đợt, chọn sản phẩm, nhập giá và suất, thấy % giảm tự tính và số đã bán. Trạng thái: Sắp chạy, Đang chạy, Đã kết thúc, Đã tắt.

## 9. Khi có lỗi

| Tình huống | Khách thấy |
|---|---|
| Hết hàng trong lúc thanh toán | Tên món, số còn lại, nút "Cập nhật giỏ". Không trừ tiền |
| Thẻ bị từ chối | Lý do bằng tiếng Việt, trả lại được với cùng đơn |
| Đơn quá 30 phút | "Đơn đã hết hạn giữ hàng", nút đặt lại |
| Trả tiền xong, webhook chưa tới | Trang cảm ơn đúng vì nó hỏi Stripe trực tiếp |
| Tìm kiếm lỗi | "Chưa tìm được, thử lại", trang không hỏng |
| Ảnh hỏng | Nền màu danh mục và tên sản phẩm |

Lỗi ở server có ghi log kèm `orderId` khi có. Không gửi nội dung lỗi thô cho khách.

## 10. Kiểm tra

- Thêm Vitest. Test cho `quoteCart`, tạo slug, trạng thái flash sale theo giờ, chuyển trạng thái đơn, mức hiển thị tồn kho.
- Test database chạy bằng PGlite, một Postgres nằm trong bộ nhớ, với đúng các migration của dự án. Đã thử: 17 migration hiện có và `unaccent`, `pg_trgm` đều chạy được. PGlite chỉ có một kết nối, nên riêng ca tranh nhau món cuối phải chạy thêm trên nhánh Neon.
- Các ca bắt buộc: hai người mua món cuối cùng thì đúng một người được; gọi `markOrderPaid` hai lần; đơn hết hạn nhả đúng kho, suất và lượt coupon; đổi giỏ rồi trả lại không bị đơn cũ chặn; suất cuối của flash sale.
- Không chạy test ghi dữ liệu vào database thật.
- Trước khi xong mỗi giai đoạn: `tsc`, lint, `next build`, và đi hết luồng mua bằng thẻ test Stripe ở 390px và 1440px.
- Giai đoạn 2: Rich Results Test, sitemap, và mọi `/products/{id}` cũ chuyển hướng đúng.
- Giai đoạn 3: Lighthouse, chỉ dùng bàn phím, "giảm chuyển động", dark mode.

## 11. Cần từ chủ shop

| Việc | Khi nào | Nếu chưa có |
|---|---|---|
| Domain mới (không bắt buộc) | Khi sẵn sàng | Web dùng địa chỉ `*.vercel.app`, và không gửi được email cho khách |
| Bật "System Environment Variables" trên Vercel | Giai đoạn 1 | Phải tự điền `NEXT_PUBLIC_SITE_URL` |
| Đồng ý trước khi migrate database thật | Mỗi giai đoạn | Chỉ chạy trên nhánh thử |
| `STRIPE_WEBHOOK_SECRET` trên Vercel | Giai đoạn 1 | Đơn chỉ cập nhật qua trang cảm ơn |
| Số tồn kho thật | Sau giai đoạn 1 | Hiện "Còn hàng", không giới hạn |
| Kiểm tra tác giả, NXB, thương hiệu, tên ngắn của phân loại | Giai đoạn 2 | Trường đó không hiện |
| Chính sách giao hàng, đổi trả, liên hệ | Giai đoạn 3 | Link không hiện |

## 12. Để builder quyết định

Cách chia file và component, tên cột chính xác, cách thực hiện transaction, trọng số xếp hạng tìm kiếm, kích thước chữ và khoảng cách cụ thể theo bản phác, bố cục chi tiết của form dashboard.

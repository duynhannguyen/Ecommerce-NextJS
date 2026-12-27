# Hướng dẫn đưa shop lên Google và Bing

Tài liệu này dành cho chủ shop. Bạn không cần biết viết code.

## Đọc trước

- **Không ai bảo đảm được vị trí đầu.** Google và Bing tự quyết định thứ hạng. Ai hứa "lên top" thì bạn nên cẩn thận.
- **Địa chỉ `*.vercel.app` khó lên hạng hơn domain riêng** (ví dụ `tenshop.vn`). Nếu định mua domain, mua sớm thì đỡ phải làm lại.
- Kết quả không đến ngay. Thường phải chờ vài ngày đến vài tuần.
- Trong tài liệu này, `<DIA_CHI_SHOP>` là địa chỉ web thật của shop, ví dụ `https://tenshop.vn`.

Web đã tự làm sẵn:

- Sơ đồ trang (sitemap) ở `<DIA_CHI_SHOP>/sitemap.xml`.
- File `robots.txt` cho phép các công cụ tìm kiếm đọc trang bán hàng.
- Tiêu đề, mô tả và dữ liệu sản phẩm (giá, còn hàng) cho máy đọc.

## Bước 1. Thêm web vào Google Search Console

1. Mở [Google Search Console](https://search.google.com/search-console/about) và đăng nhập bằng tài khoản Google của shop.
2. Bấm **Bắt đầu**, rồi thêm một "tài sản" (property) mới. Chọn loại **Tiền tố URL** (URL prefix).
3. Dán `<DIA_CHI_SHOP>` vào ô, rồi bấm **Tiếp tục**.
4. Trong danh sách cách xác minh, chọn **Thẻ HTML** (HTML tag).
5. Google hiện một dòng dạng `<meta name="google-site-verification" content="abc123...">`. Chỉ chép phần nằm trong dấu ngoặc kép sau `content=`.
6. Mở Vercel, chọn project của shop, vào **Settings > Environment Variables**.
7. Thêm biến tên `GOOGLE_SITE_VERIFICATION`, giá trị là đoạn vừa chép, chọn môi trường **Production**. Bấm **Save**.
8. Vào **Deployments**, bấm dấu `...` ở bản mới nhất, chọn **Redeploy**. Chờ đến khi xong.
9. Quay lại Google Search Console, bấm **Xác minh**.

Giữ nguyên biến này sau khi xác minh. Nếu xóa, Google sẽ mất xác minh.

Xem thêm: [thêm tài sản](https://support.google.com/webmasters/answer/34592), [xác minh quyền sở hữu](https://support.google.com/webmasters/answer/9008080).

## Bước 2. Gửi sitemap cho Google

1. Mở `<DIA_CHI_SHOP>/sitemap.xml` bằng trình duyệt. Bạn phải thấy một danh sách địa chỉ.
2. Trong Search Console, chọn mục **Sơ đồ trang web** (Sitemaps) ở cột trái.
3. Gõ `sitemap.xml` vào ô, rồi bấm **Gửi**.
4. Trạng thái "Thành công" là được. Nếu chưa, chờ một ngày rồi xem lại.

Xem thêm: [báo cáo sơ đồ trang web](https://support.google.com/webmasters/answer/7451001).

## Bước 3. Xin Google lập chỉ mục 5 trang đầu

"Lập chỉ mục" nghĩa là Google lưu trang vào kho tìm kiếm của họ.

Chọn 5 trang: trang chủ, và 4 trang danh mục (địa chỉ có `/categories/`, lấy trong sitemap). Làm lần lượt từng trang:

1. Dán địa chỉ đầy đủ vào ô tìm ở trên cùng của Search Console, rồi bấm Enter.
2. Chờ Google kiểm tra.
3. Bấm **Yêu cầu lập chỉ mục** (Request indexing).

Mỗi trang chỉ cần xin một lần. Xem thêm: [công cụ kiểm tra URL](https://support.google.com/webmasters/answer/9012289).

## Bước 4. Thêm web vào Bing

Bing cũng cung cấp kết quả cho một số công cụ khác, nên nên làm. Cách nhanh nhất là lấy dữ liệu từ Google:

1. Mở [Bing Webmaster Tools](https://www.bing.com/webmasters/about) và đăng nhập.
2. Chọn **Import** (nhập từ Google Search Console) và đồng ý cho Bing đọc tài khoản Search Console.
3. Chọn web của shop, rồi bấm **Import**.
4. Vào mục **Sitemaps**. Nếu chưa có sitemap, bấm **Submit sitemap** và dán `<DIA_CHI_SHOP>/sitemap.xml`.

## Bước 5. Kiểm tra sau 2 tuần

Đặt lịch nhắc trên điện thoại, rồi:

1. Trong Search Console, mở mục **Trang** (Pages). Xem bao nhiêu trang đã được lập chỉ mục và lý do của các trang chưa được. Xem [cách đọc báo cáo này](https://support.google.com/webmasters/answer/7440203).
2. Mở mục **Hiệu suất** (Performance). Xem khách gõ từ gì thì thấy shop.
3. Lên Google gõ `site:` kèm địa chỉ không có `https://`, ví dụ `site:tenshop.vn`. Bạn sẽ thấy các trang Google đang lưu.
4. Dán địa chỉ một trang sản phẩm vào [Rich Results Test](https://search.google.com/test/rich-results). Công cụ không được báo lỗi. Cảnh báo về trường còn thiếu thì không sao.

Một số trang chưa được lập chỉ mục sau 2 tuần là chuyện thường. Trang giỏ hàng, đăng nhập và quản lý không cần lập chỉ mục.

## Việc nên làm đều đặn

### Điền tác giả và mã GTIN

1. Đăng nhập tài khoản chủ shop, mở menu, chọn **Sản phẩm**.
2. Ở sản phẩm cần sửa, mở menu của dòng đó và chọn **Sửa sản phẩm**.
3. Điền **Tác giả**, **Nhà xuất bản** hoặc **Thương hiệu**.
4. Điền **Mã GTIN / ISBN**: dãy số dưới mã vạch ở bìa sau sách hoặc trên bao bì.
5. Bấm **Lưu thay đổi**.

Chỉ điền điều bạn chắc chắn đúng. Không biết thì để trống.

### Viết mô tả riêng

- Viết bằng lời của shop. Không chép nguyên văn từ trang khác.
- Câu đầu tiên nên nói rõ đây là món gì và dành cho ai. Google thường lấy đoạn đầu làm mô tả.
- Nói những điều khách hay hỏi: khổ giấy, số trang, chất liệu, cỡ ngòi.

### Xin đánh giá thật

- Nhờ khách đã mua viết đánh giá trên trang sản phẩm.
- Không tự viết đánh giá, không nhờ người chưa mua viết, không tặng quà để đổi lấy điểm cao.

### Không đổi đường dẫn tùy tiện

Ô **Đường dẫn** là phần cuối địa chỉ trang. Khi bạn đổi, địa chỉ cũ không còn mở được, kể cả link Google đã lưu. Chỉ đổi khi thật cần.

## Đổi sang domain riêng sau này

Làm lúc vắng khách. Nếu không quen, nhờ người làm kỹ thuật làm cùng.

1. Mua domain.
2. Trong Vercel, vào **Settings > Domains**, thêm domain và làm theo hướng dẫn về DNS.
3. Vào **Settings > Environment Variables**, đặt `NEXT_PUBLIC_SITE_URL` là `https://<domain-moi>` cho **Production**. Nếu ở đó có biến `AUTH_URL` hoặc `NEXTAUTH_URL`, đặt nó cùng địa chỉ này.
4. **Redeploy**.
5. Cập nhật địa chỉ mới ở các dịch vụ:
   - Đăng nhập Google: địa chỉ callback `https://<domain-moi>/api/auth/callback/google`. Thêm địa chỉ mới, chưa xóa địa chỉ cũ.
   - Đăng nhập GitHub: địa chỉ callback `https://<domain-moi>/api/auth/callback/github`. GitHub chỉ nhận một địa chỉ, nên làm việc này ngay trước bước 6.
   - Stripe: địa chỉ webhook `https://<domain-moi>/api/stripe`. Nếu tạo webhook mới, cập nhật `STRIPE_WEBHOOK_SECRET` rồi redeploy.
   - Email: xác minh domain ở Resend, rồi đặt `EMAIL_FROM`.
6. Đặt hàng thử và đăng nhập thử.
7. Trong **Settings > Domains**, cho địa chỉ `*.vercel.app` cũ chuyển hướng sang domain mới, chọn mã **308** (chuyển vĩnh viễn).
8. Trong Search Console, thêm tài sản mới cho domain mới (làm lại Bước 1 đến 3).
9. Ở tài sản cũ, dùng [công cụ Thay đổi địa chỉ](https://support.google.com/webmasters/answer/9370220) để báo cho Google.
10. Trong Bing, thêm domain mới và gửi lại sitemap.

Giữ chuyển hướng ít nhất một năm.

## Đọc thêm

[Hướng dẫn SEO cơ bản của Google](https://developers.google.com/search/docs/fundamentals/seo-starter-guide).

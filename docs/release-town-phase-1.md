# Phát hành phố 3D, giai đoạn 1

Làm đúng thứ tự. Không ghi mật khẩu, khóa hay URL database vào file này.

## 1. Database

Migration `0020_town_visit` chỉ thêm một bảng, dùng để đếm lượt vào phố. Chưa có bảng thì phố vẫn chạy và khách vẫn mua được hàng, nhưng lượt vào không được ghi và trang `/dashboard/town` báo lỗi.

- [ ] Nếu database đã có migration mà nhánh `main` chưa có (ví dụ phần flash sale), dừng lại và xem hai bên trước. Drizzle chỉ chạy migration có giờ tạo **mới hơn** migration cuối cùng trong database.
- [ ] Chạy trên một nhánh Neon thử trước. Xem dòng `Migrate host:` để chắc chắn đúng database:

  ```powershell
  $env:MIGRATE_URL = "<URL_DATABASE_THU>"
  npm run db:migrate
  ```

- [ ] Mở phố trên database thử, đi vài phút, rồi xem `/dashboard/town` có lượt đó.
- [ ] Chạy trên database thật khi chủ shop đồng ý.

## 2. Hai tiệm mới

- [ ] Trong `/dashboard/categories`, tạo danh mục "Họa cụ" và "Quà tặng". Tên phải đúng để có slug `hoa-cu` và `qua-tang`, vì hình của tiệm gắn với slug.
- [ ] Hai danh mục cũng hiện trên menu của shop thường ngay khi tạo. Nếu chưa muốn khách thấy danh mục trống, đợi có hàng rồi tạo.

## 3. Deploy

- [ ] `npm run build` qua, và in dòng `Town size: ... KB gzip (limit 350).`
- [ ] Mở `/town` trên một điện thoại thật.

## Đã kiểm tra trên bản build, ngày 2027-01-01

| Trường hợp | Kết quả |
|---|---|
| JavaScript riêng của phố | 300 KB gzip. Trang chủ, trang sản phẩm và phần tải đầu của `/town` không có three.js |
| Lệnh vẽ và tam giác ở quảng trường | 31 và khoảng 17.000 |
| Đi bằng phím, bấm chuột, cần điều khiển | Đạt |
| Chrome giả lập 390×844, 844×390, 320×640 | Đạt, không tràn ngang. Trên 320 px đã sửa nút nhắc bị tràn chữ |
| Tốc độ | 145 hình/giây trên máy tính có card RTX 4050 |
| Giao diện sáng, tối, giảm chuyển động | Đạt |
| Không có WebGL | Hiện lời báo và link về shop, header dùng được |
| Ảnh sản phẩm lỗi, `/api/stock` lỗi | Sách hiện tên thay cho ảnh, vẫn thêm vào giỏ được |
| Tìm không dấu rồi tới kệ, thêm vào giỏ, mở giỏ, thanh toán | Tới trang đăng nhập có `callbackUrl=/checkout`. Không đặt đơn thật |

Chưa kiểm tra: điện thoại thật, trình đọc màn hình thật, máy yếu, trang `/dashboard/town` với dữ liệu thật, và so điểm Lighthouse trước với sau.

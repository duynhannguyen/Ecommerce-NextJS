# Phát hành phố 3D (giai đoạn 1 đến 4)

Làm đúng thứ tự. Không ghi mật khẩu, khóa hay URL database vào file này.

## 1. Database: chạy TRƯỚC khi deploy

| Migration | Nội dung | Nếu deploy mà chưa chạy |
|---|---|---|
| `0020_town_visit` | Đếm lượt vào phố | Chỉ phần thống kê lỗi |
| `0021_town_room` | Hạc, nhiệm vụ, đồ trang trí, phòng | Khách đăng nhập không lưu được gì trong phố |
| `0022_town_reward` | Mã thưởng, thêm 2 cột vào `discountCode` | **Build trên Vercel lỗi** (trang sản phẩm đọc cột mới lúc build), nên cả bản preview cũng không deploy được |

Cả ba chỉ thêm bảng và cột. Code cũ vẫn chạy bình thường với database mới, nên chạy migration trước là an toàn.

- [ ] Nếu database đã có migration mà nhánh `main` chưa có (ví dụ phần flash sale), dừng lại và xem hai bên trước. Drizzle chỉ chạy migration có giờ tạo **mới hơn** migration cuối cùng trong database.
- [ ] Chạy trên một nhánh Neon thử trước. Xem dòng `Migrate host:` để chắc chắn đúng database:

  ```powershell
  $env:MIGRATE_URL = "<URL_DATABASE_THU>"
  npm run db:migrate
  ```

- [ ] Chạy trên database thật khi chủ shop đồng ý.

Các file `0021` và `0022` có đoạn viết tay ở cuối (ràng buộc CHECK và hai dòng cài đặt mã thưởng). Đừng tạo lại hai file này bằng `db:generate`.

## 2. Hai tiệm mới

- [ ] Trong `/dashboard/categories`, tạo danh mục "Họa cụ" và "Quà tặng". Tên phải đúng để có slug `hoa-cu` và `qua-tang`, vì hình của tiệm gắn với slug.
- [ ] Menu của shop thường chỉ hiện danh mục đã có hàng. Trong phố, tiệm hiện ngay cả khi còn trống.

## 3. Deploy

- [ ] `npm run build` qua, và in dòng `Town size: ... KB gzip (limit 350).`
- [ ] Mở `/town` trên một điện thoại thật: đi dạo, nhặt một con hạc, trang trí phòng, mở link chia sẻ ở máy khác.

## 4. Mã thưởng: bật khi đã sẵn sàng

Hai mốc đều **tắt** khi mới phát hành. Vào `/dashboard/town`, phần "Mã thưởng trong phố":

- [ ] Xem mức giảm, đơn tối thiểu, số ngày và số mã mỗi tháng. Dòng "Shop giảm tối đa" là số tiền nhiều nhất có thể mất trong một tháng.
- [ ] Đánh dấu "Đang phát mã" rồi bấm Lưu.
- [ ] Mỗi tuần xem bảng "Mã đã phát gần đây". Một người có thể lập nhiều tài khoản: tắt mã lạ ngay trong bảng đó.

Tắt một mốc chỉ dừng phát mã mới. Mã khách đã nhận vẫn dùng được, trừ khi bạn tắt từng mã.

## Thông tin cho người làm tiếp

- Mẫu mới dựng bằng `PaperModel`. Gọi `.shade()` một lần ở cuối để có bóng ở góc. Mẫu ghép từ mẫu đã có bóng thì đưa vào bằng `by`, nếu không chỗ đó bị tối hai lần.
- Đừng đặt cây giữa camera và cửa tiệm. Có test cho việc này.
- Ngày của hạc và nhiệm vụ tính theo giờ Việt Nam. Danh sách chỗ giấu hạc ở `lib/town/cranes.ts`: chỉ thêm vào cuối, vì lượt nhặt lưu số thứ tự của chỗ.
- Mẫu 3D của sản phẩm chọn theo tên: bảng chữ ở `lib/town/product-look.ts`, mẫu ở `components/town/models/products.ts`. Tên không có chữ nào trong bảng thì xem nhãn của phân loại, ví dụ nhãn "compa". Vẫn không rõ thì món là một hộp quà.
- Đồ trang trí ở `lib/town/decorations.ts`, mẫu 3D ở `components/town/models/decorations.ts`. Đừng đổi `id`: database lưu theo `id`.
- `/rooms/{mã}` chỉ gửi đồ trang trí, và tên hoặc hàng đã mua khi chủ phòng bật. `tests/town-share.test.ts` giữ điều này.

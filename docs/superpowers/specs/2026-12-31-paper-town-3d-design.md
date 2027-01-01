# Thiết kế: Phố Gấp Trang, chế độ mua sắm 3D

- **Ngày:** 2026-12-31
- **Trạng thái:** chủ shop duyệt mẫu 3D và yêu cầu viết kế hoạch giai đoạn 1 ngày 2026-12-31. Kế hoạch: `../plans/2026-12-31-paper-town-phase-1-street.md`
- **Mẫu 3D:** `2026-12-31-paper-town-bookshop-mockup.html` (cùng thư mục). Đây là mẫu thử để chọn phong cách, không phải code dùng cho web.

Ký hiệu: **[Bạn]** là điều chủ shop đã nói hoặc chọn. **[Đề xuất]** là quyết định của người thiết kế, chủ shop có thể đổi khi duyệt.

## 1. Mục đích

- **[Bạn]** Web có thêm chế độ 3D low poly: một khu mua sắm, khách điều khiển nhân vật đi mua hàng.
- **[Bạn]** Khách dành nhiều thời gian hơn trên web.
- **[Bạn]** Shop có điểm khác biệt so với shop khác.
- **[Bạn]** Có cả phố khám phá và góc học tập của riêng khách. Có mã giảm giá làm phần thưởng.

Cảnh 3D đẹp chỉ giữ khách trong lần đầu. Vì vậy thiết kế dựa trên một vòng lặp:

> Dạo phố → tìm hạc giấy và giúp người dân → đổi hạc lấy đồ trang trí → trang trí góc học tập → hôm sau quay lại vì có hạc mới.

### Xong nghĩa là gì

1. Khách đi từ quảng trường tới một sản phẩm bất kỳ, thêm vào giỏ và ra trang thanh toán mà không phải rời phố.
2. Mọi sản phẩm đang bán đều có mặt trong phố. Admin thêm, ẩn hoặc sửa sản phẩm thì phố tự đổi theo, không cần sửa code.
3. Chạy được trên máy tính và điện thoại.
4. Trang web thường không chậm đi và không đổi cách dùng.
5. Admin xem được khách ở trong phố bao lâu và có quay lại không.

### Không làm trong đợt này

- Không có nhiều người chơi cùng lúc, không có chat.
- Không có nhạc và âm thanh.
- Không có thanh toán bên trong cảnh 3D. Stripe cần form riêng của họ.
- Không có hạc vàng hằng tuần. Có thể thêm sau, khi phố đã có khách.
- Không bán hạc hoặc đồ trang trí lấy tiền thật.
- Không có kính VR.

### Điều sẽ làm dự án thất bại

- Khách phải vào phố mới mua được hàng, hoặc phố làm việc mua hàng khó hơn.
- Phần 3D làm chậm trang chủ hoặc trang sản phẩm.
- Shop mất tiền vì mã thưởng bị lạm dụng.
- Lộ món khách đã mua mà khách không muốn cho người khác biết.

## 2. Các cách đã cân nhắc

### Lý do khách ở lại

| Cách | Được | Mất |
|---|---|---|
| **A. Phố khám phá** ✔ | Vừa chơi vừa xem sản phẩm, có lý do quay lại mỗi ngày | Cần giới hạn mã thưởng |
| **B. Góc học tập** ✔ | Khách gắn bó lâu | Phòng trống khi chưa mua gì, cần nhiều mẫu 3D |
| C. Phố đông người | Sống động khi đông | Vắng khi ít khách, cần máy chủ chạy liên tục |

**[Bạn]** chọn A và B.

### Phong cách và nơi đặt phòng

- **[Đề xuất]** Phố bằng giấy gấp, vì hợp tên "Gấp Trang" và low poly vốn giống giấy gấp. Đã cân nhắc: một tiệm sách duy nhất, bàn học khổng lồ, đảo bay.
- **[Đề xuất]** Góc học tập là gác mái của một căn nhà cạnh quảng trường. Đã cân nhắc: một trang riêng (hai phần rời nhau), một góc trong tiệm sách (không giống phòng của mình).

### Cách làm mẫu 3D

| Cách | Được | Mất |
|---|---|---|
| **Dựng khối bằng code** ✔ | Không tải file mẫu, màu lấy đúng màu shop, sửa nhanh | Khó làm hình phức tạp |
| Vẽ bằng Blender | Chi tiết hơn | Cần cài thêm phần mềm, file tải nặng hơn |
| Dùng gói mẫu miễn phí | Có ngay | Giống web khác, khó hợp phong cách giấy |

**[Đề xuất]** Dựng bằng code. Mẫu tiệm Sách đã chứng minh cách này đủ đẹp với 2.744 tam giác.

### Đồ họa (đổi ngày 2027-01-01)

**[Bạn]** Phố ban đầu hơi thô. Bạn muốn đồ họa mềm và ấm như phần "virtual world" của một project khác của bạn.

**[Đề xuất]** Vẫn dựng bằng code, không dùng file, hình hay code của project đó. Những gì đã đổi:

- Mọi khối có cạnh bo, mọi thứ tròn thì tròn thật (`paper-model.ts`).
- Góc, khe và chân tường tối dần. Máy tính một lần khi dựng mẫu và ghi vào màu của đỉnh, nên không tốn gì lúc đi dạo (`shade.ts`).
- Có trời, mây, đồi cây và sương xa (`sky.tsx`, `land.ts`). Ban đêm có sao, đèn đường và đèn lồng giấy.
- Đường lát đá, cỏ, hoa, cây tán tròn. Camera thấp hơn để thấy được trời.
- Nhân vật có đầu tròn, áo len và khăn. Người đội nón lá.
- Cả phố khoảng 240.000 tam giác. Máy chậm tự tắt bóng đổ và giảm độ nét.

## 3. Trải nghiệm

### 3.1 Bản đồ

```
            [Nhà của bạn]
             gác mái = góc học tập
                  |
 [Sách] ---- quảng trường ---- [Sổ tay]
                  |
 [Bút viết] ------+------ [Dụng cụ học tập]
                  |
          [Quầy tính tiền]
```

- Quảng trường có bảng banner (dùng banner đang chạy của shop) và kệ "Mới lên kệ" (8 sản phẩm mới nhất).
- Bốn danh mục hiện có mỗi nơi có một mặt tiền thiết kế riêng. Danh mục mới dùng mặt tiền chung, với tên và màu của danh mục.
- Phố có 8 chỗ cho cửa tiệm, theo thứ tự danh mục. Chỗ thứ 8 là "Tiệm tạp hóa", chỉ mở khi cần: nó bán sản phẩm chưa có danh mục và sản phẩm của danh mục thứ 8 trở đi. Nhờ vậy sản phẩm nào cũng mua được trong phố.
- Bên trong mỗi tiệm là một cảnh riêng. Vào cửa thì đổi cảnh.
- **[Đề xuất]** Mỗi phòng trong tiệm chứa tối đa 60 sản phẩm. Hiện tiệm Sách nhiều nhất, có 40. Quá 60 thì tiệm tự có thêm phòng, nối bằng một cánh cửa.

### 3.2 Vào và ra

- Trang phố ở `/town`. **[Đề xuất]** Tên URL bằng tiếng Anh vì dự án vừa đổi mọi đường dẫn sang tiếng Anh.
- Trang chủ có một thẻ "Dạo phố 3D" bằng ảnh tĩnh, dưới banner. Menu tài khoản có mục "Góc học tập".
- Phố hiện toàn màn hình. Luôn có nút "Về shop thường".
- Lần đầu, khách đứng ở quảng trường và thấy hướng dẫn 3 bước. Từ khi có góc học tập, khách đã đăng nhập bắt đầu ở phòng mình từ lần thứ hai.
- Trang cảm ơn sau khi trả tiền có thêm link "Về phố" nếu khách đi thanh toán từ phố.

### 3.3 Nhân vật và điều khiển

- **[Đề xuất]** Khách chọn một con vật bằng giấy gấp: cáo, mèo, thỏ hoặc gấu. Đổi được bất cứ lúc nào. Lựa chọn lưu trên trình duyệt, và lưu theo tài khoản từ giai đoạn 2.
- Máy tính: WASD hoặc phím mũi tên để đi, hoặc bấm chuột vào chỗ muốn tới. Kéo chuột để xoay góc nhìn. Phím E để tương tác.
- Điện thoại: cần điều khiển ở nửa trái, kéo ở nửa phải để xoay, nút tròn để tương tác. Dùng được cả màn hình dọc và ngang.
- Camera ở phía sau và trên cao, theo nhân vật. Tường che nhân vật thì mờ đi.
- Va chạm dùng hình tròn và hình hộp đơn giản. Không dùng thư viện vật lý.

### 3.4 Mua hàng

- Mỗi sản phẩm đang bán có một chỗ trên kệ, mặt trước quay ra ngoài. Chỗ được xếp tự động từ danh sách sản phẩm.
- Mỗi sản phẩm là một mẫu 3D bằng giấy, không dán ảnh chụp (đổi ngày 2027-01-01 theo yêu cầu của chủ shop). Mẫu chọn theo tên sản phẩm, rồi theo nhãn, và lấy màu của các phân loại. Riêng sách có bìa thật ở mặt trước. Món không rõ loại là một hộp quà.
- Tới gần thì sản phẩm nhô lên và hiện tên, giá. Tương tác thì mở một bảng HTML có ảnh, tên, giá, phân loại, tình trạng hàng, nút "Thêm vào giỏ" và link "Xem chi tiết".
- Hết hàng thì sản phẩm vẫn trên kệ, có nhãn "Hết hàng", và không thêm vào giỏ được.
- Giỏ hàng là giỏ hiện có (`useCartStore`). Giỏ trên tay nhân vật đầy dần theo số món.
- Quầy tính tiền mở giỏ hàng hiện có, rồi tới `/checkout`. Giá luôn do server tính như hiện nay.
- Mỗi tiệm có một chủ tiệm. Nói chuyện thì mở ô tìm kiếm (dùng `/api/search`). Chọn kết quả thì nhân vật được đưa tới đúng kệ, kể cả khi ở tiệm khác.

### 3.5 Hạc giấy và nhiệm vụ

- Mỗi ngày có **5 con hạc** ở 5 chỗ, chọn từ khoảng 40 chỗ có sẵn trong phố. Ngày tính theo giờ Việt Nam. Mọi khách có cùng 5 chỗ trong một ngày.
- Mỗi ngày có **một nhiệm vụ**: một người dân nhờ tìm một sản phẩm đang còn hàng. Khách tới đúng kệ và bấm "Đây rồi". Không cần mua. Thưởng 3 hạc.
- Khách chưa đăng nhập vẫn nhặt được hạc và làm được nhiệm vụ. Trình duyệt giữ kết quả của ngày hôm đó. Đăng nhập trong ngày thì server kiểm tra lại rồi cộng hạc vào tài khoản, và nhiệm vụ cũng tính cho cột mốc đầu tiên. Sang ngày mới thì mất, và web nói rõ điều này khi nhặt con đầu tiên.
- Lần đầu có tài khoản trong phố thì được tặng 10 hạc để thử trang trí.

### 3.6 Góc học tập

- Ai cũng có sẵn bàn, ghế, đèn và một kệ trống.
- **Đồ đổi bằng hạc:** cây cảnh, thảm, tranh, mèo, màu tường và đồ tương tự. Giá từ 5 đến 30 hạc. Bản đầu có 3 bộ sưu tập, mỗi bộ 7 món, tổng giá mỗi bộ khoảng 100 hạc. Khách chăm chỉ xong một bộ trong khoảng 2 tuần.
- Khách đặt đồ theo ô vuông trên sàn hoặc theo ô trên tường, xoay từng 90 độ, và cất đi được. Dùng được bằng chạm, chuột và bàn phím.
- **Hàng đã mua:** món trong đơn đã trả tiền tự có trong kho đồ của phòng. Sách và sổ lên kệ, món khác lên bàn. Kệ hiện 24 món mới nhất, và khách đổi được món nào hiện ra. Đơn bị hủy thì món đó biến mất.
- **Chia sẻ:** phòng mặc định riêng tư. Khách bật chia sẻ thì có link `/rooms/{mã ngẫu nhiên}`, ai có link cũng xem được. Tắt đi thì link hết tác dụng, bật lại thì có link mới.
- **[Đề xuất]** Phòng chia sẻ **không hiện hàng đã mua**, trừ khi khách bật riêng mục "Hiện sách và đồ tôi đã mua". Tên sách có thể là chuyện riêng tư.
- Phòng chia sẻ không hiện email, địa chỉ, giá tiền, mã đơn hay ngày mua. Tên khách chỉ hiện khi khách bật. Không có ô nhập chữ tự do, nên shop không phải kiểm duyệt nội dung.

### 3.7 Mã thưởng

**[Bạn]** Bản đầu có hai cột mốc:

| Cột mốc | Điều kiện server kiểm tra được | Mặc định **[Đề xuất]** |
|---|---|---|
| Chuyến dạo phố đầu tiên | Đã nhặt ít nhất 1 hạc và xong 1 nhiệm vụ | Giảm 10.000 ₫ cho đơn từ 100.000 ₫ |
| Đủ một bộ sưu tập | Có đủ 7 món của một bộ. Mỗi tài khoản nhận một lần, không phải mỗi bộ một lần | Giảm 20.000 ₫ cho đơn từ 200.000 ₫ |

- Mã gắn với một tài khoản, dùng một lần, hết hạn sau 14 ngày, giảm số tiền cố định.
- Mỗi cột mốc có trần **100 mã mỗi tháng** theo giờ Việt Nam. Với mặc định này, shop giảm tối đa 3.000.000 ₫ mỗi tháng. Hết trần thì khách vẫn giữ quyền nhận, và web báo quay lại tháng sau.
- Chỉ tài khoản có email đã xác minh, hoặc đăng nhập bằng Google hay GitHub, mới nhận được mã.
- Admin đổi mức giảm, đơn tối thiểu, số ngày, trần tháng, và bật tắt từng cột mốc ở `/dashboard/town`. **Cả hai mốc tắt khi mới phát hành.** Admin tự bật.
- Khách thấy mã của mình trong góc học tập và ở phần mã giảm giá của trang thanh toán, bấm một lần là áp dụng.
- Rủi ro còn lại: một người lập nhiều tài khoản. Đơn tối thiểu và trần tháng giữ thiệt hại nhỏ.

## 4. Kỹ thuật

### 4.1 Thư viện

- `three`, `@react-three/fiber` bản 8, `@react-three/drei` bản 9 và `@types/three`. Dự án dùng React 18, nên không dùng `@react-three/fiber` bản 9.
- Không cần Blender, không cần dịch vụ hay API mới.

### 4.2 Cách ghép vào dự án

- Phần 3D chỉ tải ở `/town` và `/rooms/*`, bằng import động, không chạy ở server.
- `/town` là trang tĩnh làm mới sau 60 giây, đọc sản phẩm qua `pageDb` với `listProducts` và `listCategories`. Phải thêm file này vào danh sách trong `tests/db-cache.test.ts`. Sửa sản phẩm thì `revalidate` như trang chủ. Tồn kho mới nhất lấy qua `/api/stock` như trang sản phẩm.
- Ảnh bìa sách tải qua `/_next/image` ở cỡ 256 px. Cùng địa chỉ web nên WebGL đọc được, và file nhỏ. Chỉ tải ảnh của tiệm đang vào. Riêng quảng trường tải sẵn ngay khi mở phố: ảnh trong bảng của 8 món mới (mỗi phân loại một ảnh), bìa nếu là sách, và ảnh món Thỏ Bông tìm.
- Chữ, nút, bảng sản phẩm và hộp thoại là HTML thường phía trên khung 3D, dùng lại `components/ui`.
- Bảng màu 3D lấy từ các màu trong `globals.css`. Giao diện sáng là ban ngày, giao diện tối là ban đêm có đèn.
- Phần luật chơi (chọn chỗ hạc, nhiệm vụ, giá đồ, xếp kệ, đặt đồ, va chạm) là hàm thuần trong `lib/town/`, tách khỏi phần vẽ, để test được bằng Vitest.
- Action server dùng `userAction` và `adminAction`, khai báo trước rồi export sau, theo ghi chú trong `server/safe-action.ts`.

### 4.3 Database

Chỉ thêm bảng và cột, không xóa gì. Tên có thể đổi khi viết plan.

| Bảng | Nội dung |
|---|---|
| `townProfile` | Mỗi khách một dòng: con vật, số hạc (không âm), cách xếp phòng, màu tường, mã chia sẻ, hai lựa chọn hiện tên và hiện hàng đã mua |
| `craneClaim` | Khách, ngày, chỗ. Khóa chính là cả ba, nên không nhặt hai lần |
| `questClaim` | Khách, ngày. Mỗi ngày một lần |
| `decorationOwned` | Khách, mã món đồ |
| `rewardClaim` | Khách, cột mốc, mã đã phát. Khóa chính là khách và cột mốc |
| `rewardSetting` | Cài đặt của từng cột mốc |
| `townVisit` | Mã lượt ngẫu nhiên, khách nếu đã đăng nhập, giờ bắt đầu, số giây, số món thêm vào giỏ |

`discountCode` thêm hai cột có thể trống:
- `ownerId`: chỉ khách này dùng được mã.
- `minOrder`: tạm tính trước khi giảm phải từ mức này.

Danh sách đồ trang trí, giá hạc và bộ sưu tập nằm trong code, vì mẫu 3D của chúng cũng nằm trong code.

### 4.4 Quy tắc server

- Server tự tính 5 chỗ hạc và nhiệm vụ của ngày. Trình duyệt chỉ gửi "tôi nhặt chỗ này".
- Cộng hạc, trừ hạc, nhận đồ và phát mã chạy trong transaction (`server/tx.ts`). Bấm hai lần chỉ có một kết quả.
- Phát mã khóa dòng cài đặt của cột mốc trước khi đếm, để không vượt trần tháng.
- Người viết script có thể nhận đủ 8 hạc mỗi ngày mà không cần đi dạo. Chấp nhận điều này, vì hạc không đổi thẳng ra tiền.
- `loadCoupon` coi mã của người khác là không dùng được, với cùng một câu báo lỗi, để không lộ mã có thật.
- `computeQuote` kiểm tra `minOrder` trên tạm tính. Chưa đủ thì báo "Mã này dùng cho đơn từ 100.000 ₫" và không giảm.
- Mã có `ownerId` không bao giờ hiện trên trang sản phẩm (`couponsFor`). Trong `/dashboard/coupon`, chúng không nằm lẫn với mã thường.
- Đơn bị hủy hoặc hết hạn thì lượt dùng mã được trả lại như hiện nay, và mã vẫn theo ngày hết hạn cũ.

### 4.5 Hiệu năng

| Mục | Mức |
|---|---|
| JavaScript thêm vào trang chủ và trang sản phẩm vì phần 3D | 0, trừ link và ảnh tĩnh |
| JavaScript của riêng `/town` | tối đa 350 KB sau khi nén |
| Tam giác trong khung hình | tối đa 150.000 |
| Lệnh vẽ mỗi khung hình | tối đa 150 |
| Tốc độ | 60 hình/giây trên máy tính thường, từ 30 trên điện thoại tầm trung |

- Mỗi tòa nhà gộp thành một hoặc vài khối, màu lưu theo đỉnh. Mẫu thử chưa gộp, nên không được chép thẳng vào web.
- Vật lặp lại (cây, bút chì, đá lát) dùng instancing.
- Trên GPU yếu (đo với Intel UHD), cái tốn là tô màu từng điểm ảnh, không phải số tam giác. Vì vậy bóng đổ dùng bản đồ 2048 px và chỉ lọc kỹ ở mép bóng, và nền, đồi, trời vẽ sau cùng. Đã thử cắt cảnh thành ô để bỏ phần ngoài khung hình: không nhanh hơn.
- Bóng đổ vẽ một lần cho cả phố hoặc cả phòng, và chỉ vẽ lại khi có vật đổ bóng thay đổi. Vật luôn di chuyển (nhân vật, hạc) không đổ bóng thật mà có vệt bóng mềm dưới chân. Nếu cho chúng `castShadow`, bóng lại phải vẽ ở mỗi khung hình.
- Mỗi loại tiệm có sơ đồ riêng trong `lib/town/rooms.ts` và mẫu riêng trong `components/town/models/rooms/`. Chỗ kệ chưa có hàng thì bày đồ trang trí. Phần này tải sau khi phố đã hiện (tối đa 40 KB), mỗi phòng dưới 70.000 tam giác.
- Máy yếu thì tự tắt bóng đổ và giảm độ nét. Tab bị ẩn thì dừng vẽ.

### 4.6 Khi có lỗi và khả năng tiếp cận

- Máy không có WebGL, hoặc mất WebGL giữa chừng: hiện lời báo và link tới shop thường. Giỏ hàng vẫn còn.
- Một ảnh bìa không tải được: hiện màu danh mục và tên sách.
- Nhặt hạc khi mất mạng: báo chưa lưu được và cho thử lại, không báo thành công giả.
- Trong phố luôn có nút "Xem dạng danh sách" tới trang danh mục tương ứng.
- Mọi bảng và nút dùng được bằng bàn phím và trình đọc màn hình. Không ai cần dùng 3D để mua hàng.
- Khách bật giảm chuyển động: camera không lướt, vật trang trí đứng yên.
- `/town` có tiêu đề và mô tả cho Google. `/rooms/*` không cho lập chỉ mục.

### 4.7 Đo kết quả

- `/dashboard/town` hiện theo ngày: số lượt vào, thời gian ở giữa (trung vị), tỉ lệ khách đăng nhập quay lại trong 7 ngày, số món thêm vào giỏ từ phố, số mã đã phát và đã dùng.
- Không lưu địa chỉ IP. Thời gian chỉ tính khi tab đang mở, tối đa 4 giờ mỗi lượt.
- **[Đề xuất]** Mục tiêu tháng đầu: trung vị từ 3 phút, và 20% khách đăng nhập quay lại trong 7 ngày. Đây là phỏng đoán để có mốc so sánh, vì web chưa đo số liệu nào.

## 5. Bốn giai đoạn

Mỗi giai đoạn có plan riêng, chạy được và đưa lên web được. Làm lần lượt.

1. **Phố mua sắm:** `/town`, nhân vật, 4 tiệm, mua hàng, tìm kiếm, ngày đêm, điện thoại, đo lượt vào. Căn nhà có biển "Sắp mở".
2. **Hạc và góc học tập:** hạc, nhiệm vụ, đồ trang trí, xếp phòng, lưu theo tài khoản.
3. **Hàng đã mua và chia sẻ:** kệ sách từ đơn hàng, link phòng, lựa chọn riêng tư.
4. **Mã thưởng:** hai cột mốc, cài đặt trong dashboard, thay đổi trong hệ thống mã.

Sau giai đoạn 1, xem số liệu rồi mới làm tiếp.

## 6. Ràng buộc

- Giữ Next.js 14, React 18, Tailwind, Drizzle, Neon, Stripe và next-auth.
- Mọi chữ khách thấy là tiếng Việt, xưng "bạn". `tests/ui-language.test.ts` kiểm tra điều này.
- Vercel Hobby chỉ cho cron chạy một lần mỗi ngày. Thiết kế này không cần cron mới.
- Migration chạy trên một nhánh Neon riêng trước. Chỉ chạy trên database thật khi chủ shop đồng ý.
- Database trong `.env.local` có bảng `flashSale` và một migration mà nhánh `main` chưa có. **[Đề xuất]** Phố 3D đi trước. Migration của phố là `0020`, và phần flash sale tạo lại migration của nó sau đó. Kệ hàng lấy giá từ `listProducts`, nên sẽ hiện giá sale khi flash sale đổi hàm này.

## 7. Kiểm tra

- Test hàm thuần: chỗ hạc theo ngày, xếp kệ khi thêm hoặc ẩn sản phẩm, va chạm, đặt đồ trong phòng.
- Test database bằng PGlite: nhặt hai lần, hai yêu cầu cùng lúc, hạc không âm, trần tháng, mã của người khác, đơn tối thiểu, mã bị trả lại khi hủy đơn.
- Test rằng phòng chia sẻ không chứa email, giá, mã đơn, và không chứa hàng đã mua khi khách chưa bật.
- Kiểm tra trên trình duyệt thật: máy tính, điện thoại dọc và ngang, giao diện sáng và tối, chỉ dùng bàn phím, giảm chuyển động, không có WebGL.
- Đo lại trang chủ và trang sản phẩm trước và sau, để chắc chắn không chậm đi.

## 8. Để người làm tự quyết

- Hình dáng cụ thể của 3 tiệm còn lại, căn nhà, quầy, người dân, 4 con vật và đồ trang trí, miễn hợp với mẫu tiệm Sách.
- Vị trí 40 chỗ giấu hạc, lời thoại, tên các bộ sưu tập và giá từng món trong khoảng đã nêu.
- Cách cho `/town` hiện toàn màn hình trong khi layout gốc có header và footer.
- Cấu trúc thư mục, tên bảng và tên cột.

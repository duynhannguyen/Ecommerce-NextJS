# Giai đoạn 4: Flash sale. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin tạo đợt flash sale có giờ và số suất thật; khách thấy đúng giá đúng lúc và không ai mua quá số suất.

**Architecture:** Flash sale là một nguồn giá nữa cho `computeQuote`, và một loại hàng giữ nữa trong transaction của `placeOrder`. Không có đường tính giá thứ hai. Trang được cache gửi kèm giờ bắt đầu và kết thúc, còn client tự đổi trạng thái theo giờ server.

**Tech Stack:** Như giai đoạn 1 đến 3.

**Spec:** `docs/superpowers/specs/2026-12-22-shop-redesign-design.md` (mục 5.3, 7.2, 8)

**Cần xong trước:** giai đoạn 1, 2, 3 (đã merge, PR #2).

**Cập nhật 2026-12-28:** Tên route theo bản đổi tên tiếng Anh (commit `6d8590a`): `/product/[slug]`, `/categories/[slug]`, `/checkout`, `/search`, `/dashboard/flash-sales/new`. Migration kế tiếp là `0020` (cuối cùng hiện có là `0019_banner`). Hàm trả kho nằm ở `returnHold` trong `server/orders/release.ts`; `transition.ts` gọi hàm đó khi hủy đơn nên không cần sửa riêng.

**Tiến độ 2026-12-29:** Task 1 đến 5 đã viết xong code và test (`npm test`: 1408 test qua). Task 6 chưa làm: cần database `dev`, Stripe test và trình duyệt. Chưa chạy `npm run build`: database hiện tại chưa có migration `0020`, nên cần migrate trước. Khác kế hoạch: `useServerNow(initial)` nhận giờ của trang cache, không nhận `tickMs`; `ProductCard.offers` và `asOf` là tùy chọn.

## Global Constraints

- Mọi Global Constraints của giai đoạn 1 đến 3 vẫn áp dụng.
- Một đợt chạy trong khoảng `[startsAt, endsAt)`. Giờ của server quyết định giá.
- Giá sale và số suất tính cho cả sản phẩm, chung cho mọi phân loại. Số suất `null` là không giới hạn.
- `0 < salePrice < product.price`. Dòng flash sale không nhận coupon.
- Không trộn hai giá trong một dòng. Không có đồng hồ tự đặt lại, không có số bán bịa.
- "Đã giữ" gồm cả đơn đang chờ thanh toán. Trang bán hàng ghi `Còn 6/20 suất`, không ghi "đã bán".
- Khối flash sale chỉ hiện khi có đợt đang chạy hoặc sẽ chạy trong 24 giờ.

## Review Focus

1. Hai phân loại của cùng một sản phẩm sale trong một giỏ: tính chung một giới hạn suất. (Task 2)
2. Đợt sale kết thúc khi khách đang ở trang thanh toán: khách thấy giá mới trước khi trả tiền, không bị trừ giá cao hơn. (Task 3)
3. Máy khách sai giờ vài tiếng: đồng hồ và giá vẫn đúng. (Task 4)
4. Admin đổi giá gốc xuống thấp hơn giá sale: khách trả giá thấp hơn và không thấy "giảm giá" âm. (Task 2)
5. Hai admin lưu hai đợt trùng giờ cùng lúc: chỉ một đợt được lưu. (Task 1)

## File Structure

| File | Trách nhiệm |
|---|---|
| `lib/flash-sale.ts` | Trạng thái, chọn giá, kiểm tra dữ liệu; thuần |
| `server/flash-sale/{queries,save}.ts` | Đọc cho trang bán hàng; lưu và chặn trùng giờ |
| `lib/server-clock.ts` | Giờ server ở client |
| `components/flash-sale/*` | Đồng hồ, thanh suất, khối trang chủ |
| `app/dashboard/flash-sales/*`, `app/flash-sale/page.tsx` | Trang quản lý và trang khách |

---

### Task 1: Dữ liệu, quy tắc và lưu đợt sale

**Files:** Modify: `server/schema.ts`; Create: migration `0020_flash_sale`, `lib/flash-sale.ts`, `server/flash-sale/save.ts`, `server/actions/{save-flash-sale,toggle-flash-sale,delete-flash-sale}.ts`; Test: `tests/flash-sale.test.ts`, `tests/flash-sale-save.test.ts`

| Bảng | Cột |
|---|---|
| `flashSale` | `id serial`, `name text not null`, `startsAt tz not null`, `endsAt tz not null`, `active boolean not null default true`, `createdAt tz`, `CHECK (endsAt > startsAt)` |
| `flashSaleItem` | `id serial`, `saleId → flashSale on delete cascade`, `productId → product on delete restrict`, `salePrice integer not null CHECK (> 0)`, `slots integer null`, `taken integer not null default 0`, `CHECK (taken >= 0 AND (slots IS NULL OR taken <= slots))`, unique `(saleId, productId)` |
| `orderProduct` | `flashSaleItemId integer null → flashSaleItem on delete set null`, `listPrice integer`, `flashReserved integer not null default 0` |

**Interfaces — Produces:**
```ts
// lib/flash-sale.ts
export type SaleStatus = "upcoming" | "running" | "ended" | "off";
export function saleStatus(s: { active: boolean; startsAt: Date; endsAt: Date }, now: Date): SaleStatus;
export type SaleOffer = { itemId: number; saleId: number; salePrice: number; slots: number | null; remaining: number | null; startsAt: string; endsAt: string };
export function activeOffer(offers: SaleOffer[], listPrice: number, now: Date): SaleOffer | null; // đang chạy, còn suất, salePrice < listPrice
export function percentOff(listPrice: number, salePrice: number): number; // Math.floor
export const FlashSaleSchema: z.ZodType; // name, startsAt, endsAt, items: { productId, salePrice, slots }[] (1..50)
// server/flash-sale/save.ts
export async function saveFlashSale(d: { db: Db; tx: RunTx; now: () => Date }, input: FlashSaleInput & { id?: number }): Promise<{ ok: true; id: number } | { ok: false; message: string }>;
```

- [ ] **Step 1: Viết test lỗi**

```ts
test("biên giờ", () => { saleStatus đúng startsAt là "running"; đúng endsAt là "ended"; active false là "off" });
test("hết suất hoặc giá gốc đã thấp hơn giá sale thì activeOffer là null");
expect(percentOff(190000, 149000)).toBe(21);
test("trùng sản phẩm và giờ thì từ chối, nêu tên đợt và sản phẩm"); // 'Sổ Lò Xo Capybara đã có trong đợt "Giáng sinh" (20:00, 24/12/2026).'
test("đợt nối tiếp nhau đúng một thời điểm thì được");               // A kết thúc 20:00, B bắt đầu 20:00
test("đợt đã tắt không tính là trùng; bật lại thì kiểm tra lại");
test("giá sale bằng hoặc cao hơn giá gốc thì từ chối");
test("đang chạy: đổi salePrice, startsAt hoặc bỏ sản phẩm thì từ chối; tăng slots hoặc đổi endsAt thì được");
test("slots thấp hơn taken thì từ chối");
test("đợt đã có đơn thì không xóa được, chỉ tắt được");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Kiểm tra trùng giờ nằm trong transaction, sau `pg_advisory_xact_lock(4207)`, nên hai admin lưu cùng lúc không lọt. Các action là `adminAction` và gọi `revalidateCatalog()`, `revalidatePath("/flash-sale")`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: add flash sale data and rules`.

---

### Task 2: Giá sale trong báo giá

**Files:** Modify: `lib/pricing/quote.ts`, `server/orders/load-quote.ts`; Test: bổ sung `tests/quote.test.ts`, `tests/load-quote.test.ts`

**Interfaces — Produces:** `QuoteVariant` thêm `offer: SaleOffer | null`. `QuoteLine` thêm `sale: { itemId: number; endsAt: string } | null`. `QuoteLineError` thêm `"NOT_ENOUGH_SLOTS"`. `listPrice` là giá gốc; `unitPrice` là giá phải trả.

- [ ] **Step 1: Viết test lỗi**

```ts
test("dòng sale dùng giá sale và giữ giá gốc");              // unitPrice 12000, listPrice 16000
test("coupon 10% mọi sản phẩm bỏ qua dòng sale");            // sale 12000x1 + Bút 8500x2 → discount 1700, total 27300
test("coupon cố định mọi sản phẩm chỉ trừ tới tổng dòng thường"); // Fixed 20000 với giỏ trên → discount 17000, total 12000 → bị chặn vì dưới 15000
test("hai phân loại chung suất: còn 2, mua 2 và 1");         // dòng sau có NOT_ENOUGH_SLOTS, maxQuantity 0; canCheckout false
test("còn 2 suất, mua 3 một dòng: NOT_ENOUGH_SLOTS, maxQuantity 2");
test("hết suất thì về giá gốc, không lỗi");
test("sale chưa bắt đầu hoặc đã kết thúc thì giá gốc");
test("giá gốc thấp hơn giá sale thì trả giá gốc, sale null");
test("suất khách tự giữ trong đơn chờ được tính là còn");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Suất chia theo thứ tự dòng trong giỏ. `maxQuantity` là số nhỏ hơn giữa tồn kho và suất còn lại.
- [ ] **Step 4:** `npm test`. Expected: PASS, và mọi test báo giá cũ vẫn qua. Commit `feat: price carts with flash sales`.

---

### Task 3: Giữ suất khi đặt hàng, và báo giá đổi

**Files:** Modify: `server/orders/{place,release,transition}.ts`, `components/cart/{cart-drawer,cart-line}.tsx`, `components/checkout/*`, `lib/use-cart-quote.ts`, `scripts/race-last-item.ts`; Create: `lib/price-changes.ts`; Test: bổ sung `tests/orders.test.ts`, `tests/price-changes.test.ts`

**Interfaces — Produces:**
```ts
export type PriceChange = { variantId: number; title: string; from: number; to: number };
export function diffPrices(prev: Quote | null, next: Quote): PriceChange[];
```

- [ ] **Step 1: Viết test lỗi**

```ts
test("đặt hàng giữ suất cùng lúc với kho");                       // taken 0 → 2, orderProduct.unitPrice là giá sale, listPrice là giá gốc
test("suất cuối chỉ thuộc về một người; người kia không mất kho"); // ok false, tồn kho không đổi
test("đơn hết hạn hoặc bị hủy trả lại suất đúng một lần");
test("đợt kết thúc trong lúc chờ: thử trả lại vẫn dùng đơn cũ và giá sale"); // cùng orderId, amount không đổi
test("đợt kết thúc trước khi đặt: expectedTotal cũ thì không tạo đơn, trả quote giá gốc");
test("đợt bị xóa hoặc tắt khi đơn đang chờ: đơn vẫn trả được, nhả đơn không lỗi");
test("diffPrices nêu món đổi giá, bỏ qua món mới thêm");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Trong transaction của `placeOrder`, sau khi trừ kho: với từng `itemId` tăng dần, `UPDATE flashSaleItem SET taken = taken + q` khi đợt đang bật, `now` nằm trong khoảng, `slots IS NULL OR taken + q <= slots`, và `salePrice` bằng giá đã báo. Không có dòng trả về thì rollback và trả báo giá mới. `releaseOrder` và hủy đơn trừ `flashReserved` khỏi `taken`.
- [ ] **Step 4:** Giỏ và trang thanh toán: khi giá đổi, dòng đó ghi `Giá vừa đổi từ 12.000 ₫ thành 16.000 ₫` cho tới khi khách bấm `Đã hiểu` hoặc sửa giỏ. Ở trang thanh toán, nút trả tiền bị khóa cho tới khi khách xác nhận giá tăng. Báo giá được tải lại khi đợt sale trong giỏ tới giờ kết thúc và khi khách quay lại tab.
- [ ] **Step 5:** `NOT_ENOUGH_SLOTS` hiện `Chỉ còn 2 suất giá sale`. Script tranh hàng có thêm chế độ `--slots`. Expected trên nhánh `dev`: 10 người, 3 suất → đúng 3 đơn, `taken = 3`.
- [ ] **Step 6:** `npm test`. Expected: PASS. Commit `feat: reserve flash sale slots with orders`.

---

### Task 4: Giờ server, đồng hồ và hiển thị

**Files:**
- Create: `app/api/now/route.ts`, `lib/server-clock.ts`, `lib/countdown.ts`, `components/flash-sale/{countdown,slot-bar,flash-sale-section,sale-price}.tsx`, `app/flash-sale/page.tsx`, `server/flash-sale/queries.ts`
- Modify: `server/catalog/{types,queries}.ts`, `components/catalog/product-card.tsx`, `components/product/{buy-box,sticky-buy-bar}.tsx`, `app/page.tsx`, `lib/seo/json-ld.ts`, `app/sitemap.ts`, `components/layout/category-nav.tsx`
- Test: `tests/countdown.test.ts`, bổ sung `tests/json-ld.test.ts`

**Interfaces — Produces:**
```ts
// GET /api/now → { now: string }, no-store
export function useServerNow(tickMs?: number): Date; // lệch giờ đo một lần mỗi lượt mở trang; chưa đo xong thì dùng giờ máy
export function countdownParts(target: Date, now: Date): { days: number; hours: string; minutes: string; seconds: string; done: boolean };
// ProductCard và ProductDetail thêm offers: SaleOffer[]  (đang chạy và sẽ chạy trong 24 giờ)
export async function listSales(db: Db, now: Date): Promise<{ running: SaleView[]; upcoming: SaleView[] }>;
export type SaleView = { id: number; name: string; startsAt: string; endsAt: string; products: ProductCard[] };
```

- [ ] **Step 1: Viết test lỗi:** còn 2 giờ 14 phút 5 giây → `"02","14","05"`; còn 25 giờ → `days: 1, hours: "01"`; đã qua → `done: true`, mọi số bằng 0, không âm; JSON-LD khi sale chạy có `price: 149000`, `priceValidUntil` là giờ kết thúc, và `priceSpecification` với `priceType: "https://schema.org/StrikethroughPrice"`, `price: 190000`; sale chưa chạy thì giá gốc và không có `priceValidUntil`.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết.
- [ ] **Step 4:** Đồng hồ: chữ số vừa đổi lật 250ms. `role="timer"`, nhãn `Kết thúc lúc 20:00, 24/12/2026`; không đọc từng giây cho trình đọc màn hình. Giờ chỉ hiện sau khi client chạy; HTML từ server ghi giờ kết thúc bằng chữ, nên không lệch hydration.
- [ ] **Step 5:** Khối trang chủ theo bản phác, ở giữa hero và "Mới lên kệ", tối đa 6 sản phẩm. Sắp chạy: `Bắt đầu sau`, giá sale chưa hiện, thẻ ghi `Sắp giảm giá`. Hết giờ: khối tự biến mất và giá trên thẻ trở lại, không cần tải lại trang.
- [ ] **Step 6:** Trang sản phẩm: giá sale đỏ, giá gốc gạch ngang có chữ ẩn `Giá gốc`, `−21%`, đồng hồ, thanh suất. Hết suất: `Đã hết suất`, giá gốc. Thẻ ở mọi trang có giá sale và `−21%`.
- [ ] **Step 7:** `/flash-sale`: đợt đang chạy, rồi sắp chạy. Không có đợt nào: `Chưa có đợt flash sale nào.` và sản phẩm mới. Link `Flash sale` trên thanh danh mục chỉ có khi có đợt.
- [ ] **Step 8:** `npm run build`: trang chủ và sản phẩm vẫn tĩnh. Thử với giờ máy lệch 3 tiếng. `npm test`. Commit `feat: show flash sales on the storefront`.

---

### Task 5: Trang quản lý flash sale

**Files:** Create: `app/dashboard/flash-sales/{page,sale-list}.tsx`, `app/dashboard/flash-sales/[id]/page.tsx`, `app/dashboard/flash-sales/sale-form.tsx`; Modify: `app/dashboard/layout.tsx`, `server/actions/create-product.ts`

- [ ] **Step 1:** Danh sách: tên, giờ, trạng thái (`Sắp chạy`, `Đang chạy`, `Đã kết thúc`, `Đã tắt`), số sản phẩm, suất đã giữ trên tổng.
- [ ] **Step 2:** Form (`/dashboard/flash-sales/new` khi tạo): tên, giờ bắt đầu và kết thúc ghi rõ `Giờ Việt Nam`, chọn sản phẩm có tìm kiếm, và bảng gồm giá gốc, giá sale, `% giảm` tự tính, số suất, đã giữ, tổng tồn kho. Số suất lớn hơn tồn kho thì cảnh báo, vẫn cho lưu.
- [ ] **Step 3:** Đợt đang chạy: khóa đúng các ô mà Task 1 từ chối và nói lý do. Lỗi trùng giờ hiện cạnh sản phẩm bị trùng. Dữ liệu đã nhập không mất khi lưu lỗi.
- [ ] **Step 4:** Form sản phẩm cảnh báo khi giá gốc mới thấp hơn hoặc bằng giá sale của đợt đang hoặc sắp chạy: `Sản phẩm này đang có giá sale 12.000 ₫. Khách sẽ trả giá thấp hơn.`
- [ ] **Step 5:** Dùng được ở 390px và bằng bàn phím. `npm test`. Commit `feat: flash sale dashboard`.

---

### Task 6: Kiểm tra cả giai đoạn

- [ ] **Step 1:** Trên nhánh `dev`: tạo đợt bắt đầu sau 2 phút, dài 5 phút, 3 suất. Mở sẵn trang chủ và trang sản phẩm. Expected: giá tự đổi khi bắt đầu, và trở lại khi kết thúc, sai lệch dưới 2 giây.
- [ ] **Step 2:** Mua trong lúc sale bằng thẻ test: số tiền trên Stripe, đơn hàng và trang cảm ơn giống nhau.
- [ ] **Step 3:** Để đợt kết thúc khi đang ở trang thanh toán. Expected: thấy thông báo giá đổi, chưa bị trừ tiền.
- [ ] **Step 4:** Chạy `race-last-item --slots`, toàn bộ `npm test`, `npm run build`, Lighthouse theo mức của giai đoạn 3, và Rich Results Test cho một sản phẩm đang sale.
- [ ] **Step 5:** Chụp màn hình trang chủ, sản phẩm, giỏ, dashboard ở 390px và 1440px, gửi chủ shop xem. Commit sửa lỗi nếu có.

**Lên production (chỉ khi chủ shop đồng ý):** migrate → deploy → chạy thử một đợt ngắn với một sản phẩm trước khi thông báo cho khách.

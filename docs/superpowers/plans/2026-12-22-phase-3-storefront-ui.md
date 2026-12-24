# Giai đoạn 3: Giao diện "Góc học tập vui" và banner. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang bán hàng có giao diện và animation theo bản phác đã duyệt, và admin tự quản lý banner.

**Architecture:** Màu, font, bo góc và thời gian chuyển động nằm trong token, nên component không tự đặt màu. Animation dùng CSS khi được; framer-motion chỉ cho ngăn kéo và danh sách có món vào ra. Ảnh bay vào giỏ dùng Web Animations API trong một module riêng. Banner có quy tắc thuần để test, và trang chủ chỉ nhận kết quả.

**Tech Stack:** Tailwind 3.4, shadcn, framer-motion 11, embla-carousel (đã có), vaul (đã có), `next/font`.

**Spec:** `docs/superpowers/specs/2026-12-22-shop-redesign-design.md` (mục 7). **Bản phác:** `docs/superpowers/specs/2026-12-22-shop-home-mockup.html`. Mở file này trong trình duyệt trước khi bắt đầu; nó quyết định kích thước, khoảng cách và cảm giác chuyển động.

**Cần xong trước:** giai đoạn 1 và 2.

## Global Constraints

- Mọi Global Constraints của giai đoạn 1 và 2 vẫn áp dụng. Chạy skill `modern-web-guidance` trước khi viết HTML, CSS hoặc JavaScript phía client.
- Màu: xanh `#2453E6`, vàng `#FFD640`, xanh đậm `#17255A`, hồng `#FFC4D3`, bạc hà `#BDEED4`, trời `#C5E2FF`, bơ `#FFE9A3`, giá sale `#C8261A`. Component dùng token, không ghi mã màu.
- Font: Baloo 2 cho tiêu đề và giá, Be Vietnam Pro cho phần còn lại, subset có `vietnamese`. Bo góc: ô 20px, ảnh bìa 6px, nút tròn hết.
- Chuyển động: bay vào giỏ 620ms, thẻ 450ms (nghiêng 5°, to 7%), đổi phân loại 220ms, banner 500ms, ngăn kéo 300ms. Easing nảy `cubic-bezier(.3,1.7,.5,1)`. Chỉ `transform` và `opacity`, trừ hàng giỏ thu lại.
- `prefers-reduced-motion: reduce`: không bay, trượt, nghiêng, tự chạy banner.
- Không có hiệu ứng hiện dần khi cuộn. Không dùng emoji làm icon. Không có số liệu giả.
- Vùng bấm tối thiểu 44×44px trên mobile. Tương phản chữ ≥ 4.5:1. Focus luôn thấy rõ. Không tràn ngang từ 320px.
- Không đổi props của component dữ liệu từ giai đoạn 2, trừ khi task ghi rõ.

## Review Focus

1. Tên sản phẩm rất dài, một từ dài, hoặc giá 7 chữ số: thẻ và giỏ không vỡ. (Task 3, 6)
2. Tắt JavaScript hoặc mạng chậm: vẫn thấy sản phẩm, banner đầu và link. (Task 5)
3. Bấm "Thêm vào giỏ" nhiều lần rất nhanh: số lượng đúng, không còn ảnh kẹt trên màn hình. (Task 3)
4. Banner hết hạn khi trang đang được cache: không hiện quá 60 giây sau giờ hết hạn. (Task 4, 5)
5. Link banner `javascript:`, `//evil.com` hoặc `http://`: bị từ chối khi lưu. (Task 4)

## File Structure

| File | Trách nhiệm |
|---|---|
| `app/globals.css`, `tailwind.config.ts`, `app/fonts.ts` | Token |
| `components/layout/*` | Header, thanh danh mục, footer, chọn sáng tối |
| `lib/motion/fly-to-cart.ts` | Ảnh bay vào giỏ |
| `lib/banner.ts`, `server/banner/*` | Quy tắc và dữ liệu banner |
| `components/home/*` | Các khối trang chủ |

---

### Task 1: Token, font và nút

**Files:** Create: `app/fonts.ts`; Modify: `app/globals.css`, `tailwind.config.ts`, `app/layout.tsx`, `components/ui/{button,input,badge,card,dialog,drawer}.tsx`; Test: `tests/contrast.test.ts`

**Interfaces — Produces:** class Tailwind `bg-tile-{yellow,pink,mint,sky,butter}`, `text-sale`, `bg-ink`, `font-display`, `rounded-tile`, `rounded-cover`, `ease-bounce-out`; `lib/tile-color.ts` export `TILE_CLASS: Record<CategoryColor, string>`; biến thể nút `primary | sun | outline | ghost | destructive`, cỡ `sm | md | lg | icon`.

- [ ] **Step 1: Viết test lỗi** đọc token trong `globals.css` và tính tương phản WCAG: chữ trắng trên `--primary`, `--ink` trên 5 màu ô, `--sale` trên nền thẻ, `--muted-foreground` trên nền, cho cả hai theme. Expected mỗi cặp ≥ 4.5.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Thay token. Bỏ `--foreground-rgb`, `--background-start-rgb`, `--background-end-rgb`, và `body` dùng `bg-background text-foreground`. Điền `--chart-1..5`. Dark: nền `#0E1638`, thẻ `#17214D`, ô giữ màu tươi với chữ `--ink`.
- [ ] **Step 4:** `next/font/google` cho hai font với `subsets: ["latin", "vietnamese"]`, `display: "swap"`, qua biến CSS.
- [ ] **Step 5:** `npm test`, `npm run build`. Commit `feat: add Góc học tập design tokens`.

---

### Task 2: Header, danh mục, footer

**Files:** Create: `components/layout/{header,category-nav,footer,theme-toggle,skip-link}.tsx`, `lib/shop-pages.ts`; Modify: `app/layout.tsx`, `components/navigation/{logo,account-menu,user-button}.tsx`; Delete: `components/navigation/nav.tsx`

**Interfaces — Produces:** nút giỏ có `data-cart-target` (Task 3 dùng); `SHOP_PAGES: { label: string; href: string; ready: boolean }[]` trong `lib/shop-pages.ts`, footer chỉ hiện mục `ready: true`.

- [ ] **Step 1:** Desktop, một hàng: logo, ô tìm kiếm, đổi sáng tối, tài khoản, giỏ vàng có chữ `Giỏ` và số. Hàng dưới: danh mục. Header dính, không che nội dung khi nhảy tới link (`scroll-padding-top`).
- [ ] **Step 2:** Mobile: hàng một là logo, tài khoản, giỏ; hàng hai là ô tìm kiếm **rộng hết màn hình**; hàng ba là danh mục vuốt ngang. Bản phác để ô tìm kiếm cùng hàng với logo nên quá hẹp; không làm theo điểm này.
- [ ] **Step 3:** Rê chuột vào logo thì góc giấy gấp phóng 1.25 trong 300ms. Số trên giỏ là `cartCount`, có `aria-live="polite"` và nhãn `Giỏ hàng, 3 món`.
- [ ] **Step 4:** Đổi sáng tối có 3 lựa chọn: Sáng, Tối, Theo máy; dùng được khi chưa đăng nhập.
- [ ] **Step 5:** Footer: danh mục, tài khoản, tên và câu giới thiệu. `SHOP_PAGES` có Giao hàng, Đổi trả, Liên hệ với `ready: false` cho tới khi chủ shop gửi nội dung.
- [ ] **Step 6:** Kiểm tra ở 320, 390, 768, 1440px, cả hai theme. Commit `feat: new header, category nav and footer`.

---

### Task 3: Thẻ sản phẩm và ảnh bay vào giỏ

**Files:** Create: `lib/motion/fly-to-cart.ts`, `components/product/{price,swatches,cover-image,stock-tag}.tsx`; Modify: `components/catalog/{product-card,product-grid}.tsx`; Test: `tests/fly-to-cart.test.ts` (môi trường `jsdom`)

**Interfaces — Produces:**
```ts
export function flyToCart(from: HTMLElement, opts?: { reduced?: boolean }): Promise<void>; // luôn resolve, luôn dọn ảnh bản sao
// <CoverImage src alt fit="cover" | "contain" color={CategoryColor} priority? sizes />
// <Price value={number} listPrice?={number} size="md" | "lg" />
// <Swatches variants value onChange max={5} />
```

- [ ] **Step 1: Viết test lỗi:** `reduced: true` thì không thêm phần tử nào vào `body`; không có `[data-cart-target]` thì vẫn resolve; `animate` ném lỗi thì ảnh bản sao vẫn được dọn; 10 lần gọi song song xong thì `body` không còn bản sao.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Quỹ đạo 3 điểm như hàm trong bản phác: giữa đường cao thêm 30px, nghiêng −14°, tới nơi thu còn 0.1. Bản sao có `aria-hidden` và `pointer-events: none`. Trạng thái giỏ đổi **ngay khi bấm**, không chờ ảnh bay tới.
- [ ] **Step 4:** Thẻ theo bản phác. Nền ảnh theo màu danh mục. Sách và sổ dùng `cover`, bút và dụng cụ dùng `contain` với `mix-blend-mode: multiply`; quyết định theo slug danh mục trong `lib/tile-color.ts`, mặc định `contain`. Cả ảnh và tên là một link; nút và chấm màu nằm ngoài link.
- [ ] **Step 5:** Chấm màu chỉ hiện khi có từ 2 phân loại, tối đa 5 rồi `+N` là link tới sản phẩm. Vùng bấm ≥ 24px, cách nhau đủ xa, có `aria-label` là tên phân loại. Hết hàng thì có gạch chéo.
- [ ] **Step 6:** Nút: `Thêm vào giỏ` → `Đã thêm` trong 1.3 giây. Hết hàng: `Hết hàng`, khóa. Thêm quá tồn: toast `Tiệm chỉ còn N`. Lưới: 2 cột từ 320px, 3 từ 768px, 4 từ 1024px.
- [ ] **Step 7:** Ảnh hỏng thì hiện nền màu và tên. `npm test`. Commit `feat: product cards and fly-to-cart`.

---

### Task 4: Dữ liệu và trang quản lý banner

**Files:**
- Modify: `server/schema.ts`, `app/api/uploadthing/core.ts` (`bannerUploader`, admin, 4MB), `app/dashboard/layout.tsx`; Create: migration `0019_banner`
- Create: `lib/banner.ts`, `lib/vn-time.ts`, `server/banner/queries.ts`, `server/actions/{save-banner,delete-banner,toggle-banner,reorder-banners}.ts`, `app/dashboard/banners/{page,banner-form,banner-list}.tsx`, `components/home/banner-slide.tsx`
- Test: `tests/banner.test.ts`, `tests/vn-time.test.ts`

**Bảng `banner`:** `id serial`, `kind text` (`text` | `image`), `title text`, `buttonLabel text`, `href text not null`, `imageUrl text not null`, `mobileImageUrl text`, `alt text`, `color text not null default 'blue'` (`blue | ink | pink | mint | yellow`), `startsAt tz`, `endsAt tz`, `active boolean not null default true`, `order integer not null default 0`, `createdAt tz default now()`.

**Interfaces — Produces:**
```ts
// lib/banner.ts
export type BannerColor = "blue" | "ink" | "pink" | "mint" | "yellow";
export const MAX_LIVE_BANNERS = 5;
export type BannerView = { id: number; kind: "text" | "image"; title: string | null; buttonLabel: string | null; href: string; imageUrl: string; mobileImageUrl: string | null; alt: string; color: BannerColor; startsAt: string | null; endsAt: string | null };
export function bannerStatus(b: { active: boolean; startsAt: Date | null; endsAt: Date | null }, now: Date): "live" | "scheduled" | "ended" | "off";
export const BannerSchema: z.ZodType; export function isSafeHref(href: string): boolean;
// lib/vn-time.ts
export function parseVnDateTime(local: string): Date | null; // "2026-12-24T20:00" là giờ Việt Nam
export function toVnInput(d: Date): string; export function formatVn(d: Date): string; // "20:00, 24/12/2026"
// server/banner/queries.ts
export async function listLiveBanners(db: Db, now: Date): Promise<BannerView[]>;
// <BannerSlide banner={BannerView} priority? /> dùng chung cho trang chủ và ô xem trước
```

- [ ] **Step 1: Viết test lỗi**

```ts
expect(parseVnDateTime("2026-12-24T20:00")!.toISOString()).toBe("2026-12-24T13:00:00.000Z");
expect(parseVnDateTime("abc")).toBeNull();
test.each(["/san-pham/a", "/flash-sale", "https://a.vn/x"])("nhận %s", (h) => expect(isSafeHref(h)).toBe(true));
test.each(["javascript:alert(1)", "//evil.com", "http://a.vn", "/\\evil.com", " ", "https://"])("từ chối %s", (h) => expect(isSafeHref(h)).toBe(false));
test("đúng giờ bắt đầu là live, đúng giờ kết thúc là ended");
test("kiểu text cần title 1 đến 40 ký tự và buttonLabel; kiểu image cần alt");
test("endsAt phải sau startsAt");
test("banner live thứ 6 không có trong listLiveBanners, thứ tự theo order rồi id");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Mọi action gọi `revalidatePath("/")`.
- [ ] **Step 4:** Form theo sơ đồ ở spec 7.3, có hai ô xem trước dùng chính `BannerSlide`: 560×520 và 640×400. Kiểu ảnh ghi: `Desktop 1120×1040, mobile 1280×800. Chữ trong ảnh Google không đọc được, nên hãy viết mô tả.` Danh sách có trạng thái, giờ chạy, bật tắt, lên xuống, xóa có hỏi lại.
- [ ] **Step 5:** Có hơn 5 banner đang chạy thì trang quản lý báo `Chỉ 5 banner đầu được hiện.`
- [ ] **Step 6:** `npm test`. Commit `feat: manage home banners`.

---

### Task 5: Trang chủ

**Files:** Create: `components/home/{hero,banner-carousel,category-tiles,shelf}.tsx`, `lib/home.ts`; Modify: `app/page.tsx`, `app/loading.tsx`; Test: `tests/home.test.ts`

**Interfaces — Produces:**
```ts
export function buildShelves(categories: CategoryView[], products: ProductCard[]): { category: CategoryView; products: ProductCard[] }[]; // bỏ danh mục < 2 sản phẩm, tối đa 4 mỗi kệ
export function fallbackBanner(newest: ProductCard | undefined): BannerView | null; // nút "Xem ngay"
```
Trang chủ để sẵn chỗ giữa hero và "Mới lên kệ" cho khối flash sale của giai đoạn 4.

- [ ] **Step 1: Viết test lỗi** cho hai hàm: danh mục một sản phẩm không có kệ; 6 sản phẩm chỉ lấy 4; không có sản phẩm nào thì `null`.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Trang có `h1` ẩn khỏi mắt nhìn: `Tiệm Sách Gấp Trang: sách, sổ tay và đồ dùng học tập`; tiêu đề banner là `h2`.
- [ ] **Step 4:** Carousel dựa trên embla. Server render mọi slide, slide đầu hiện khi chưa có JavaScript. Ảnh slide đầu `priority`, còn lại `lazy`. Tự chuyển sau 6 giây; dừng khi hover, focus, tab bị ẩn, hoặc bấm nút dừng. Bấm nút dừng thì dừng hẳn cho tới khi bấm chạy. Có nút `Tạm dừng banner`, và chấm là nút `Banner 2 trong 3`. Một banner thì không có điều khiển. Client bỏ slide có `endsAt` đã qua.
- [ ] **Step 5:** Hero theo lưới bản phác (`1.55fr 1fr 1fr`, 2 hàng). 4 ô là 4 danh mục đầu theo `order`; ảnh là `category.image`, trống thì dùng ảnh sản phẩm mới nhất của danh mục. Ít hơn 4 ô: banner rộng thêm, không có ô trống. Màn hình ≥ 1280px: nội dung rộng tối đa 1280px, hàng hero cao hơn để ô không dẹt.
- [ ] **Step 6:** `npm run build`: `/` vẫn tĩnh. Kiểm tra với JavaScript tắt. `npm test`. Commit `feat: new home page`.

---

### Task 6: Trang sản phẩm, giỏ hàng, thanh toán

**Files:** Modify: `components/product/*`, `app/san-pham/[slug]/page.tsx`, `components/cart/*`, `components/checkout/*`, `app/thanh-toan/**`, `components/reviews/*`; Create: `components/product/sticky-buy-bar.tsx`, `components/cart/cart-line.tsx`, `lib/undo-remove.ts`; Test: `tests/undo-remove.test.ts`

**Interfaces — Produces:** store thêm `restore(line: CartLineInput, index: number): void`.

- [ ] **Step 1: Viết test lỗi:** xóa rồi hoàn tác trả món về đúng vị trí và số lượng; hoàn tác sau khi khách đã thêm lại món đó thì cộng số lượng, không tạo dòng thứ hai, không vượt 99.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết.
- [ ] **Step 4:** Trang sản phẩm: ảnh theo tỉ lệ thật trên nền màu danh mục, ảnh nhỏ bên dưới khi có từ 2 ảnh; bỏ khung `aspect-video`. Đổi phân loại: ảnh mờ dần 220ms. Thứ tự và nội dung theo spec 7.4. Mô tả rộng tối đa 68 ký tự mỗi dòng.
- [ ] **Step 5:** Thanh mua dính ở đáy trên mobile, hiện khi nút chính ra khỏi màn hình (`IntersectionObserver`), chừa `env(safe-area-inset-bottom)`, không che footer.
- [ ] **Step 6:** Đánh giá: chưa có thì `Chưa có đánh giá. Bạn viết đánh giá đầu tiên nhé.` Chọn sao là nhóm radio thật, dùng được bằng phím mũi tên.
- [ ] **Step 7:** Ngăn kéo: phải trên desktop (420px), dưới trên mobile (tối đa 85dvh); tiêu đề và tổng tiền luôn thấy. Hàng thu lại 300ms khi xóa, toast có nút `Hoàn tác` trong 5 giây. Giỏ rỗng dùng Lottie có sẵn và nút `Xem sách mới`. Thêm vào giỏ không mở ngăn kéo. Focus vào ngăn kéo khi mở và về nút giỏ khi đóng.
- [ ] **Step 8:** Thanh toán: desktop 2 cột, mobile có tóm tắt đơn gập được ở trên. Stripe `appearance` dùng font và màu của tiệm, đúng theme. Trang hoàn tất chạy Lottie một lần.
- [ ] **Step 9:** Đi hết luồng mua ở 320px với tên dài. `npm test`. Commit `feat: product, cart and checkout redesign`.

---

### Task 7: Các trang còn lại và dashboard

**Files:** Modify: `app/danh-muc/[slug]/page.tsx`, `app/tim-kiem/page.tsx`, `components/catalog/{filter-bar,search-box}.tsx`, `app/auth/**`, `components/auth/*`, `app/{error,not-found,loading}.tsx`, `app/dashboard/**`, `components/navigation/dashboard-nav.tsx`, `components/coupon/*`

- [ ] **Step 1:** Danh mục: đầu trang là dải màu danh mục với tên và mô tả. Mobile: bộ lọc trong tấm kéo lên, nút ghi số bộ lọc đang bật. Desktop: một hàng trên lưới.
- [ ] **Step 2:** 404: `Trang này đã bị gấp mất rồi`, ô tìm kiếm và 4 sản phẩm mới. Lỗi: `Trang chưa tải được. Bạn thử lại nhé.` Khung chờ có hình dạng giống nội dung thật.
- [ ] **Step 3:** Dashboard: menu dọc từ 1024px, menu ngang vuốt được trên màn hình nhỏ. Thứ tự: Đơn hàng, Sản phẩm, Danh mục, Banner, Mã giảm giá, Thống kê, Đơn của tôi, Cài đặt. Bảng rộng cuộn trong khung của nó. Biểu đồ dùng `--chart-*`.
- [ ] **Step 4:** Grep mã màu và màu cũ (`bg-yellow-`, `text-blue-`, `bg-green-`, `#[0-9a-f]{6}`) trong `app components`. Expected: chỉ còn màu phân loại từ database, logo và ảnh chia sẻ. Commit `feat: restyle listing, auth, error and dashboard pages`.

---

### Task 8: Kiểm tra cả giai đoạn

- [ ] **Step 1:** Lighthouse mobile bản production build, ở trang chủ, một danh mục, một sản phẩm: Performance ≥ 85, Accessibility ≥ 95, SEO ≥ 95. Ghi số thật. Chưa đạt thì sửa nguyên nhân lớn nhất trước.
- [ ] **Step 2:** Chỉ dùng bàn phím: tìm, mở sản phẩm, đổi phân loại, thêm giỏ, sửa giỏ, tới thanh toán.
- [ ] **Step 3:** Bật giảm chuyển động: không có gì bay, trượt hay tự chạy.
- [ ] **Step 4:** Chụp trang chủ, danh mục, sản phẩm, giỏ, thanh toán, `/dashboard/banners` ở 390px và 1440px, sáng và tối. So với bản phác và gửi chủ shop xem.
- [ ] **Step 5:** Chạy skill `web-design-guidelines` trên các file đã đổi. Sửa lỗi thật. Commit `fix: accessibility and performance pass`.

**Lên production (chỉ khi chủ shop đồng ý):** migrate → deploy → tạo ít nhất một banner thật.

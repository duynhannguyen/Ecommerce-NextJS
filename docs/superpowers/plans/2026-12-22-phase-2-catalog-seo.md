# Giai đoạn 2: Cấu trúc sản phẩm, tìm kiếm, SEO. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi sản phẩm có một trang và một URL đọc được, tìm kiếm chạy bằng Postgres, và Google cùng công cụ AI đọc được đầy đủ thông tin.

**Architecture:** `server/catalog/` là nơi duy nhất đọc sản phẩm cho trang bán hàng và trả về các kiểu đã gọn. Các trang được cache; phần theo người dùng (tài khoản, giỏ, tồn kho mới) chạy ở client. `lib/seo/` tạo metadata và JSON-LD từ cùng dữ liệu mà trang đang hiện, nên hai bên không lệch nhau.

**Tech Stack:** Như giai đoạn 1, thêm `unaccent` và `pg_trgm` của Postgres.

**Spec:** `docs/superpowers/specs/2026-12-22-shop-redesign-design.md` (mục 0, 6, 9)

**Cần xong trước:** giai đoạn 1.

## Global Constraints

- Mọi Global Constraints của `2026-12-22-phase-1-orders-stock.md` vẫn áp dụng.
- URL: `/san-pham/[slug]`, `/san-pham/[slug]?phan-loai=[variantId]`, `/danh-muc/[slug]`, `/tim-kiem?q=`. Slug không tự đổi khi đổi tên.
- Canonical của mọi phân loại và mọi URL có bộ lọc là URL gốc của trang.
- Trường trống thì không hiện và không đưa vào JSON-LD. Không bịa tác giả, thương hiệu, GTIN hay điểm đánh giá.
- Không tạo `llms.txt`.
- Trang chủ, danh mục và sản phẩm phải là trang tĩnh hoặc ISR 60 giây trong kết quả `next build` (ký hiệu `○` hoặc `●`, không phải `ƒ`). Riêng `/tim-kiem` là động.
- Toàn bộ chữ cho người dùng là tiếng Việt.

## Review Focus

1. Tên có `đ`, dấu tổ hợp (NFD), ngoặc, dấu hỏi, tab: slug sạch và không rỗng. (Task 1)
2. Mô tả chứa `</script>` hoặc HTML: không thoát ra khỏi thẻ JSON-LD. (Task 6)
3. Tìm kiếm với `%`, `_`, dấu nháy, chuỗi 500 ký tự, hoặc chỉ có khoảng trắng: không lỗi, không trả về tất cả. (Task 5)
4. `?phan-loai=` của sản phẩm khác, đã ẩn, hoặc không phải số: dùng phân loại mặc định, trang không lỗi. (Task 4)
5. Sản phẩm chưa có phân loại hoặc ảnh: không hiện ở trang bán hàng, không làm hỏng sitemap. (Task 3)

## File Structure

| File | Trách nhiệm |
|---|---|
| `lib/slug.ts`, `lib/plain-text.ts` | Tạo slug; HTML thành chữ thường |
| `server/catalog/{types,queries,search,revalidate,guards}.ts` | Đọc sản phẩm, tìm kiếm, làm mới cache |
| `lib/seo/{metadata,json-ld}.ts`, `components/seo/json-ld.tsx` | Metadata và dữ liệu có cấu trúc |
| `components/product/*` | Trang sản phẩm |
| `components/catalog/*` | Lưới, bộ lọc, ô tìm kiếm |
| `scripts/seed-catalog.ts` | Điền danh mục, slug, tác giả, tên ngắn |

---

### Task 1: Dữ liệu danh mục và script seed

**Files:**
- Modify: `server/schema.ts`, `tests/helpers/seed.ts`; Create: migration `0018_catalog`, `lib/slug.ts`, `scripts/seed-catalog.ts`, `scripts/catalog-seed-data.ts`
- Test: `tests/slug.test.ts`, `tests/catalog-seed.test.ts`

**Cột mới:**

| Bảng | Cột |
|---|---|
| `category` | `id serial pk`, `name text not null`, `slug text not null unique`, `description text`, `color text not null`, `image text`, `order integer not null default 0` |
| `product` | `slug text unique` (cho phép trống để code cũ còn chạy), `categoryId integer → category.id on delete restrict`, `author`, `publisher`, `brand`, `gtin` (`text`), `updated tz default now()` |
| `productVariants` | `label text` |

`category.color` là một trong `butter | pink | mint | sky | yellow`. Migration cũng chạy `CREATE EXTENSION IF NOT EXISTS unaccent` và `pg_trgm`.

**Interfaces — Produces:**
```ts
// lib/slug.ts
export function slugify(input: string): string;                       // tối đa 80 ký tự, cắt ở ranh giới từ; rỗng thì "san-pham"
export function uniqueSlug(base: string, taken: Set<string>): string; // base, base-2, base-3
// scripts/catalog-seed-data.ts
export const CATEGORIES: { name: string; slug: string; color: string; description: string; productIds: number[] }[];
export const PRODUCT_FACTS: Record<number, { author?: string; publisher?: string; brand?: string }>;
export function suggestLabel(productTitle: string, productType: string): string;
```

- [ ] **Step 1: Viết test lỗi**

```ts
expect(slugify("Tuổi Trẻ Đáng Giá Bao Nhiêu")).toBe("tuoi-tre-dang-gia-bao-nhieu");
expect(slugify("Tuổi Trẻ Đáng Giá".normalize("NFD"))).toBe("tuoi-tre-dang-gia");
expect(slugify("\tBạn Đắt Giá Bao Nhiêu? ( Tái bản 2021 )")).toBe("ban-dat-gia-bao-nhieu-tai-ban-2021");
expect(slugify("???")).toBe("san-pham");
expect(uniqueSlug("so-tay", new Set(["so-tay", "so-tay-2"]))).toBe("so-tay-3");
expect(suggestLabel("Sổ Lò Xo Chic Kit B5 - Kẻ Ngang - 80 Trang 70gsm", "Sổ Lò Xo Chic Kit B5 - Foldermate 42719 - Màu Hồng")).toBe("Màu Hồng");
expect(suggestLabel("Bút Máy Chipy - Thiên Long FTC-020", "Bút Máy Chipy - Thiên Long FTC-020 - Thân Hồng - Mực Xanh")).toBe("Thân Hồng - Mực Xanh");
expect(suggestLabel("Bút Chì Gỗ HB Maped", "Bút Chì Gỗ HB Maped 851721 Đen - Cam")).toBe("Đen - Cam");
expect(suggestLabel("Định Luật Murphy", "Định Luật Murphy ( Tái bản 2024 )")).toBe("Tái bản 2024");
expect(suggestLabel("Hộp 6 Ống Mực Bút Máy Chipy", "Thiên Long FPIC-020 - Mực Xanh")).toBe("Mực Xanh");
expect(suggestLabel("Sổ Lò Xo Capybara - Không Kẻ 154 Trang - WanLongDa ZZ-265", "Sổ Lò Xo Capybara - Mẫu 3 ")).toBe("Mẫu 3");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. `slugify` thay `đ/Đ` trước, rồi `normalize("NFD")` và bỏ dấu. `suggestLabel` dùng quy tắc chung; ca nào quy tắc không ra đúng thì ghi thẳng vào bảng ngoại lệ theo `variantId`, không làm quy tắc phức tạp thêm.
- [ ] **Step 4:** `CATEGORIES` theo bảng ở spec 6.1: Sách `yellow`, Sổ tay `pink`, Bút viết `mint`, Dụng cụ học tập `sky`. Mô tả một câu mỗi danh mục, chỉ nói loại hàng có thật.
- [ ] **Step 5:** `PRODUCT_FACTS` lấy từ tag đang có:

| id | Tác giả | Nhà xuất bản | Thương hiệu |
|---|---|---|---|
| 36 | John Gray | Hồng Đức | |
| 35 | Sasaki Fumio | NXB Lao Động | |
| 34 | Rosie Nguyễn | NXB Hội Nhà Văn | |
| 26 | Roxie Nafousi | | |
| 25 | Vãn Tình | | |
| 33 | | | Maped |
| 32 | | | Deli |
| 31 | | | WanLongDa |
| 30 | | | Foldermate |
| 28, 29 | | | Thiên Long |

Sản phẩm 27 để trống tác giả và in cảnh báo: tag ghi "Trương Văn Thành" nhưng ảnh bìa có tên khác. Chủ shop quyết định.

- [ ] **Step 6:** `seed-catalog.ts` đọc `MIGRATE_URL`. Không có `--apply` thì in bảng: sản phẩm, slug, danh mục, tác giả, NXB, thương hiệu; và bảng 21 phân loại: tên cũ → `label`. Có `--apply` thì ghi, chỉ điền vào ô đang trống, gộp khoảng trắng và tab thừa trong tag, bỏ tag trùng. Chạy lần hai: 0 thay đổi.
- [ ] **Step 7:** `npm test`, chạy trên nhánh `dev`, gửi hai bảng cho chủ shop xem. Commit `feat: add categories, slugs and product facts`.

---

### Task 2: Form admin cho dữ liệu mới

**Files:**
- Create: `app/dashboard/categories/{page,category-form,category-list}.tsx`, `server/actions/{save-category,delete-category,reorder-categories}.ts`, `types/category-schema.ts`, `server/catalog/revalidate.ts`
- Modify: `types/{product-shema,variant-schema}.ts`, `server/actions/{create-product,create-variant,delete-product,delete-variant,set-stock,set-hidden}.ts`, `app/dashboard/add-product/product-form.tsx`, `app/dashboard/products/product-variants.tsx`, `app/dashboard/layout.tsx`, `app/api/uploadthing/core.ts` (`categoryUploader`, admin, 2MB)
- Test: `tests/product-form.test.ts`, `tests/category.test.ts`

**Interfaces — Produces:**
```ts
// server/catalog/revalidate.ts — gọi sau mọi thay đổi của admin
export function revalidateCatalog(slugs?: { product?: string | null; category?: string | null }): void; // "/", trang sản phẩm, trang danh mục, "/sitemap.xml"
// ProductSchema thêm
categoryId: number; slug?: string; author?, publisher?, brand?: string (≤120); gtin?: string
```

- [ ] **Step 1: Viết test lỗi:** GTIN chỉ nhận 8, 12, 13 hoặc 14 chữ số có số kiểm tra đúng (`"9786047732180"` được nhận, `"9786047732181"` bị từ chối); chuỗi trống thành `null`; tạo sản phẩm trùng tên cho slug có đuôi `-2`; đổi tên không đổi slug; sửa slug tay thì được chuẩn hóa bằng `slugify`; xóa danh mục còn sản phẩm trả `{ error: "Danh mục còn sản phẩm nên chưa xóa được." }`.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết action và form. Slug hiện dưới tên với ghi chú `Đổi đường dẫn sẽ làm link cũ ngừng hoạt động.` Đổi thứ tự danh mục bằng nút lên và xuống.
- [ ] **Step 4:** Mọi action thay đổi sản phẩm, phân loại, tồn kho, danh mục gọi `revalidateCatalog`.
- [ ] **Step 5:** `npm test`. Expected: PASS. Commit `feat: manage categories and product details`.

---

### Task 3: Đọc sản phẩm cho trang bán hàng

**Files:** Create: `server/catalog/{types,queries}.ts`, `lib/plain-text.ts`; Test: `tests/catalog.test.ts`, `tests/plain-text.test.ts`

**Interfaces — Produces:**
```ts
// server/catalog/types.ts
export type CategoryColor = "butter" | "pink" | "mint" | "sky" | "yellow";
export type ReviewView = { id: number; name: string; image: string | null; rating: number; comment: string; createdAt: string };
export type VariantView = { id: number; label: string; color: string; stock: number | null; images: { url: string; alt: string }[] };
export type ProductCard = { id: number; slug: string; title: string; price: number; category: CategoryRef | null; variants: VariantView[]; createdAt: string }; // images chỉ có ảnh đầu
export type CategoryRef = { id: number; name: string; slug: string; color: CategoryColor };
export type CategoryView = CategoryRef & { description: string | null; image: string | null; productCount: number };
export type ProductDetail = ProductCard & { descriptionHtml: string; descriptionText: string; author: string | null; publisher: string | null; brand: string | null; gtin: string | null; tags: string[];
  reviews: ReviewView[]; rating: { average: number; count: number } | null; coupons: { code: string; label: string }[]; updatedAt: string };
export type CatalogFilter = { categorySlug?: string; tag?: string; inStock?: boolean; min?: number; max?: number; sort?: "moi-nhat" | "gia-tang" | "gia-giam" };
// server/catalog/queries.ts
export async function listProducts(db: Db, filter?: CatalogFilter, limit?: number): Promise<ProductCard[]>;
export async function getProductBySlug(db: Db, slug: string): Promise<ProductDetail | null>;
export async function getRelatedProducts(db: Db, product: ProductDetail, limit?: number): Promise<ProductCard[]>; // cùng danh mục, mặc định 4
export async function listCategories(db: Db): Promise<CategoryView[]>;
export async function listTags(db: Db, categorySlug: string): Promise<string[]>;
export async function findSlugByVariant(db: Db, variantId: number): Promise<{ slug: string } | null>;
// lib/plain-text.ts
export function htmlToText(html: string): string;
export function excerpt(text: string, max?: number): string; // mặc định 155, cắt ở ranh giới từ, thêm "…"
```

- [ ] **Step 1: Viết test lỗi:** mỗi sản phẩm một thẻ; sản phẩm hoặc phân loại ẩn không có mặt; sản phẩm không có phân loại, ảnh hoặc slug không có mặt; `inStock` giữ tồn `null`, bỏ sản phẩm có mọi phân loại bằng 0; sắp giá đúng; `label` trống thì dùng `productType`; alt là `Sổ Lò Xo Chic Kit B5, Màu Hồng`; `rating` là `null` khi chưa có đánh giá; coupon hết hạn, hết lượt hoặc đã tắt không có mặt; `htmlToText("<p>A&amp;B</p><p>C</p>")` là `"A&B C"`.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết bằng relational query của Drizzle. Không trả email hay mật khẩu của người đánh giá; `ReviewView` chỉ có `id, name, image, rating, comment, createdAt`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: add catalog queries`.

---

### Task 4: Trang sản phẩm, danh mục, và link cũ

**Files:**
- Create: `app/san-pham/[slug]/page.tsx`, `app/danh-muc/[slug]/page.tsx`, `components/product/{product-view,variant-picker,product-gallery,product-facts,buy-box}.tsx`, `components/catalog/{product-grid,product-card,filter-bar}.tsx`, `lib/catalog-params.ts`, `lib/variant-param.ts`, `app/not-found.tsx`
- Modify: `app/page.tsx`, `app/products/[slug]/page.tsx` (chỉ còn chuyển hướng), `components/reviews/{review,reviews,review-form}.tsx`, `server/actions/add-review.ts`
- Delete: `components/products/{products,product-tag,product-pick,product-type,product-showcase,coupon}.tsx`
- Test: `tests/variant-param.test.ts`, `tests/catalog-params.test.ts`

**Interfaces — Produces:**
```ts
export function pickVariant(variants: VariantView[], raw: string | null): VariantView; // sai hoặc thiếu → còn hàng đầu tiên, không có thì phần tử đầu
export function parseCatalogParams(sp: Record<string, string | string[] | undefined>): Omit<CatalogFilter, "categorySlug">; // ?tag= ?con-hang=1 ?tu= ?den= ?sap-xep=
export function toCatalogQuery(filter: Omit<CatalogFilter, "categorySlug">): string;
// <ProductCard product={ProductCard} priority?: boolean />, <ProductGrid products={ProductCard[]} />  — giai đoạn 3 chỉ đổi giao diện, giữ props
```

- [ ] **Step 1: Viết test lỗi:** `pickVariant` với `null`, `"abc"`, id của sản phẩm khác; `parseCatalogParams({ tu: "abc", "sap-xep": "x" })` trả `{}`; `tu` lớn hơn `den` thì đổi chỗ; đi và về qua `toCatalogQuery` cho cùng kết quả.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết hai hàm.
- [ ] **Step 4:** Trang sản phẩm: `generateStaticParams`, `revalidate = 60`, `dynamicParams = true`, thiếu → `notFound()`. HTML từ server có đủ tên, giá, mô tả, bảng thông tin và mọi phân loại. `variant-picker` đọc `phan-loai` bằng `useSearchParams` trong `Suspense`, và đổi URL bằng `window.history.replaceState`. Mỗi phân loại là nút radio có ảnh nhỏ và tên. Một phân loại thì không hiện bộ chọn.
- [ ] **Step 5:** `product-facts` là `<dl>`: Tác giả, Nhà xuất bản, Thương hiệu, Mã GTIN, Danh mục, Phân loại, Tình trạng. Chỉ hiện dòng có dữ liệu.
- [ ] **Step 6:** Danh mục: trang tĩnh gửi toàn bộ sản phẩm của danh mục. `filter-bar` lọc ở client theo URL, dùng chung hàm lọc thuần `applyFilter(products, filter)` trong `lib/catalog-params.ts`. Không còn sản phẩm nào thì hiện `Không có món nào hợp bộ lọc này` và nút `Bỏ lọc`. Thêm test cho `applyFilter` với cùng các ca của `listProducts`.
- [ ] **Step 7:** `/products/[slug]`: `findSlugByVariant` → `permanentRedirect("/san-pham/<slug>?phan-loai=<id>")`; không có → `notFound()`. Next trả 308.
- [ ] **Step 8:** Đánh giá nhận `productId` từ server qua props. `add-review`: chặn `productId` không có thật, bình luận 10 đến 1000 ký tự, và gọi `revalidateCatalog` với đúng sản phẩm. Khách phải đăng nhập như hiện nay.
- [ ] **Step 9:** Thẻ có link `/san-pham/<slug>`. Grep `/products/` trong `app components` chỉ còn file chuyển hướng.
- [ ] **Step 10:** `npm test`, `npm run build`. Expected: PASS. Commit `feat: one page per product and category pages`.

---

### Task 5: Tìm kiếm và gỡ Algolia

**Files:**
- Create: `server/catalog/search.ts`, `app/api/tim-kiem/route.ts`, `app/tim-kiem/page.tsx`, `components/catalog/search-box.tsx`
- Delete: `components/products/algolia.tsx`, `lib/algolia-client.ts`
- Modify: `server/actions/{create-variant,delete-variant}.ts`, `app/page.tsx`, `app/layout.tsx`, `package.json`
- Test: `tests/search.test.ts`

**Interfaces — Produces:**
```ts
export async function searchProducts(db: Db, query: string, limit?: number): Promise<ProductCard[]>; // mặc định 24
// GET /api/tim-kiem?q= → { items: { slug, title, price, image }[] }  tối đa 6, Cache-Control: public, s-maxage=60
```

- [ ] **Step 1: Viết test lỗi**

```ts
test.each([["so capybara", "Sổ Lò Xo Capybara"], ["SỔ LÒ XO", "Sổ Lò Xo"], ["rosie", "Tuổi Trẻ"], ["maped", "Bút Chì"], ["muc tim", "Bút Máy Chipy"], ["capybra", "Sổ Lò Xo Capybara"]])
  ("tìm %s", async (q, start) => expect((await searchProducts(db, q))[0].title.startsWith(start)).toBe(true));
test.each(["", "   ", "%", "_", "zzzz không có"])("tìm %j không trả gì", async (q) => expect(await searchProducts(db, q)).toEqual([]));
test("dấu nháy và chuỗi dài không lỗi", async () => { await searchProducts(db, "a'b\"c"); await searchProducts(db, "a".repeat(500)); });
test("khớp tên đứng trước khớp tag", ...);
test("sản phẩm ẩn không có mặt", ...);
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Chuẩn hóa `trim`, NFC, cắt 80 ký tự, tách từ, thoát `%`, `_` và `\`. Khớp khi **mọi** từ có trong chuỗi `unaccent(lower(tên + tác giả + thương hiệu + tag + label))`. Không có kết quả thì mới dùng `word_similarity ≥ 0.4` để bắt lỗi gõ. Xếp hạng: khớp tên, rồi tác giả, rồi phần còn lại, rồi mới nhất. Shop có 12 sản phẩm nên chưa cần index.
- [ ] **Step 4:** `search-box`: combobox theo ARIA (`role="combobox"`, `aria-expanded`, `aria-activedescendant`), chờ 200 ms, bỏ kết quả cũ đến muộn, mũi tên, Enter, Escape. Placeholder `Tìm sách, sổ, bút…`. Form có `action="/tim-kiem"` để dùng được khi JavaScript chưa tải. Lỗi mạng: `Chưa tìm được. Bạn thử lại nhé.`
- [ ] **Step 5:** `/tim-kiem`: `robots: { index: false, follow: true }`. Không có kết quả thì hiện `Không tìm thấy "<từ khóa>"`, các danh mục và 4 sản phẩm mới.
- [ ] **Step 6:** Gỡ `@algolia/autocomplete-js algoliasearch react-instantsearch react-instantsearch-nextjs`. Grep lại rồi gỡ `@clerk/nextjs bg next-cloudinary axios @paralleldrive/cuid2` khi không còn nơi dùng.
- [ ] **Step 7:** Grep `-ri algolia app components lib server types package.json`. Expected: không có kết quả. `npm test`. Commit `feat: replace Algolia with Postgres search`.

---

### Task 6: Metadata, JSON-LD, sitemap, robots

**Files:**
- Create: `lib/seo/{metadata,json-ld}.ts`, `components/seo/json-ld.tsx`, `app/sitemap.ts`, `app/robots.ts`, `app/icon.svg`, `app/opengraph-image.tsx`, `app/san-pham/[slug]/opengraph-image.tsx`
- Modify: `app/layout.tsx` và `page.tsx` của trang chủ, sản phẩm, danh mục, tìm kiếm, auth, dashboard, thanh toán
- Test: `tests/json-ld.test.ts`, `tests/seo.test.ts`

**Interfaces — Produces:**
```ts
export function productJsonLd(p: ProductDetail, siteUrl: string): object;
export function breadcrumbJsonLd(items: { name: string; path: string }[], siteUrl: string): object;
export function siteJsonLd(siteUrl: string): object[]; // OnlineStore và WebSite (có SearchAction)
export function serializeJsonLd(data: object): string;  // "<" thành "\u003c"
export function productMetadata(p: ProductDetail): Metadata; export function categoryMetadata(c: CategoryView): Metadata;
```

- [ ] **Step 1: Viết test lỗi**

```ts
test("nhiều phân loại thành ProductGroup", () => {
  const j = productJsonLd(chicKit, "https://x.vn");
  expect(j["@type"]).toBe("ProductGroup"); expect(j.productGroupID).toBe("30"); expect(j.url).toBe("https://x.vn/san-pham/so-lo-xo-chic-kit-b5");
  expect(j.hasVariant).toHaveLength(4);
  expect(j.hasVariant[0]).toMatchObject({ "@type": "Product", sku: "GT-59",
    offers: { "@type": "Offer", price: 26000, priceCurrency: "VND", availability: "https://schema.org/InStock", url: "https://x.vn/san-pham/so-lo-xo-chic-kit-b5?phan-loai=59", itemCondition: "https://schema.org/NewCondition" } });
});
test("một phân loại thành Product, không có hasVariant", ...);
test("sách có author và thêm loại Book", ...);            // "@type": ["Product", "Book"], author: { "@type": "Person", name: "Rosie Nguyễn" }
test("tồn 0 thành OutOfStock; tồn null thành InStock", ...);
test("không có đánh giá thì không có khóa aggregateRating; thiếu brand thì không có khóa brand", ...);
test("chặn thoát thẻ script", () => expect(serializeJsonLd({ a: "</script><b>" })).not.toContain("</script>"));
test("title và canonical", () => { expect(m.title).toBe("Tuổi Trẻ Đáng Giá Bao Nhiêu, Rosie Nguyễn"); expect(m.alternates.canonical).toBe("/san-pham/tuoi-tre-dang-gia-bao-nhieu"); });
test("robots chặn đúng nơi", () => expect(robots().rules).toMatchObject({ userAgent: "*", allow: "/", disallow: ["/dashboard", "/auth", "/api/", "/thanh-toan"] }));
test("sitemap không có hàng ẩn, không có link tương đối", ...);
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. `variesBy`: `https://schema.org/color` khi mọi `label` bắt đầu bằng `Màu` hoặc `Mực`; nếu không thì bỏ khóa này. GTIN chỉ đưa vào khi sản phẩm có đúng một phân loại.
- [ ] **Step 4:** Root metadata: `metadataBase: new URL(getSiteUrl())`, `title: { default: "Tiệm Sách Gấp Trang: sách, sổ tay và đồ dùng học tập", template: "%s | Gấp Trang" }`, Open Graph `locale: "vi_VN"`, `siteName`. Có biến `GOOGLE_SITE_VERIFICATION` thì thêm `verification.google`. Dashboard, auth, thanh toán: `robots: { index: false }`.
- [ ] **Step 5:** Ảnh chia sẻ 1200×630 bằng `next/og`: nền màu danh mục, ảnh sản phẩm, tên, giá. Font Be Vietnam Pro nằm trong `assets/fonts/`, vì font mặc định thiếu dấu tiếng Việt. `next/og` không đọc `.webp`, nên lấy ảnh qua URL `/_next/image` với `Accept: image/png` hoặc đổi sang PNG bằng `sharp`. Không lấy được ảnh thì chỉ hiện chữ.
- [ ] **Step 6:** `<html lang="vi">`. Mỗi trang có đúng một `h1`.
- [ ] **Step 7:** `npm test`, `npm run build`, `npm start`. Lấy HTML thô bằng `curl` cho một sản phẩm: có tên, giá, mô tả, JSON-LD hợp lệ. Commit `feat: add metadata, structured data and sitemap`.

---

### Task 7: Trang tĩnh và tiếng Việt

**Files:**
- Create: `components/navigation/account-menu.tsx`
- Modify: `components/navigation/{nav,user-button}.tsx`, `app/layout.tsx`, `app/error.tsx`, `app/loading.tsx`, mọi file còn chữ tiếng Anh trong `app components server types`, `lib/format-date.ts`, `lib/format-discount-type.ts`
- Test: `tests/ui-language.test.ts`

- [ ] **Step 1:** `Nav` không gọi `auth()`. `AccountMenu` (client) dùng `getSession()` của `next-auth/react` sau khi trang hiện, và có khung giữ chỗ cùng kích thước để trang không giật. Link dashboard và danh sách quyền vẫn do server quyết định.
- [ ] **Step 2:** `npm run build`. Expected: `/`, `/san-pham/[slug]`, `/danh-muc/[slug]` là `○` hoặc `●`.
- [ ] **Step 3: Viết test lỗi:** quét `app components server types`, báo lỗi khi còn các chuỗi `Login`, `Sign in`, `Sign out`, `Add to cart`, `Your cart`, `Check out`, `Something went wrong`, `Please`, `must be`, `successfully`, `Product Title`, `Coupon` trong JSX, `toast`, `message:`, `placeholder`, `aria-label`. Danh sách ngoại lệ để trong test.
- [ ] **Step 4:** Dịch hết. Thuật ngữ thống nhất: Giỏ hàng, Thanh toán, Đơn hàng, Mã giảm giá, Phân loại, Tồn kho, Danh mục, Bảng quản lý, Đăng nhập, Đăng xuất. Nút ghi rõ việc sẽ xảy ra: `Lưu sản phẩm`, không phải `Submit`.
- [ ] **Step 5:** `npm test`. Expected: PASS. Commit `feat: static storefront pages in Vietnamese`.

---

### Task 8: Kiểm tra cả giai đoạn và hướng dẫn chủ shop

**Files:** Create: `scripts/check-redirects.ts`, `docs/huong-dan-seo.md`; Modify: `README.md`

- [ ] **Step 1:** `check-redirects.ts <url>` lấy mọi `variantId`, gọi `/products/{id}`. Expected: 21/21 trả 308 tới trang 200 đúng phân loại; id không có thật trả 404.
- [ ] **Step 2:** Kiểm tra JSON-LD của một sách, một sổ nhiều phân loại, một danh mục bằng Schema Markup Validator hoặc Rich Results Test trên bản preview. Expected: 0 lỗi. Preview bị khóa thì dán HTML thô vào công cụ. Ghi các cảnh báo về trường không bắt buộc.
- [ ] **Step 3:** Lighthouse mobile bản production build: SEO ≥ 95 ở trang chủ, danh mục, sản phẩm.
- [ ] **Step 4:** Chạy lại luồng mua của giai đoạn 1 ở 390px và 1440px.
- [ ] **Step 5:** `docs/huong-dan-seo.md`, tiếng Việt, từng bước cho người không viết code: thêm web vào Google Search Console và Bing Webmaster Tools, gửi `/sitemap.xml`, xin index 5 trang đầu, kiểm tra sau 2 tuần, việc nên làm đều đặn (điền tác giả và GTIN, viết mô tả riêng, xin đánh giá thật), và cách đổi domain sau này. Ghi rõ không ai bảo đảm vị trí đầu, và địa chỉ `*.vercel.app` khó lên hạng hơn domain riêng.
- [ ] **Step 6:** `README.md`: cách chạy, biến môi trường, test, migrate, script. Commit `docs: add SEO guide and project readme`.

**Lên production (chỉ khi chủ shop đồng ý):** migrate → `seed-catalog` xem trước → chủ shop duyệt hai bảng → `--apply` → deploy → `check-redirects`.

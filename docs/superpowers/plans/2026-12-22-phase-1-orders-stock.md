# Giai đoạn 1: An toàn, đơn hàng, tồn kho. Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khách trả đúng giá do server tính, không mua quá tồn kho, và shop không bao giờ nhận tiền mà mất đơn.

**Architecture:** Server là nơi duy nhất tính tiền (`computeQuote`). Server tạo đơn và giữ hàng trong một transaction trước khi gọi Stripe. Webhook, trang cảm ơn và cron cùng gọi các hàm chạy lại được nhiều lần trong `server/orders/`. Các hàm đó nhận `db`, `tx` và `stripe` qua tham số, nên test chạy trên PGlite.

**Tech Stack:** Next.js 14.2.35, Drizzle 0.31, Neon, Stripe 16, next-safe-action 7, Zustand 4, Vitest, PGlite.

**Spec:** `docs/superpowers/specs/2026-12-22-shop-redesign-design.md` (mục 0, 3, 5, 9, 10)

## Global Constraints

- Tên shop: `Tiệm Sách Gấp Trang`, tên ngắn `Gấp Trang`. Không còn chữ `Shop&Go`, `Shopandgo`, `Buyme`, `shopandgo.online` trong code.
- Mọi số tiền là số nguyên VND. Đơn tối thiểu 15.000 ₫. Giữ hàng 30 phút. "Sắp hết" là tồn ≤ 5.
- Trình duyệt không bao giờ gửi giá để server tin. `expectedTotal` chỉ là mức trần để từ chối.
- `stock = null` nghĩa là chưa theo dõi và vẫn bán được.
- Migration chỉ thêm cột, bảng, index, và đổi quy tắc khóa ngoại. Không xóa hay đổi kiểu cột.
- **Không chạy migration hay script ghi vào database thật.** Dev dùng nhánh Neon trong `.env.local`. Migrate database thật chỉ khi chủ shop đồng ý rõ ràng.
- Không in giá trị trong `.env` ra log hay chat.
- Chữ mới cho người dùng là tiếng Việt, xưng "bạn". Action trả `{ success }` hoặc `{ error }` như code hiện nay.
- Mã giảm giá giữ tên enum hiện có: `"Percented"` và `"Fixed"`.
- Đếm dòng đã ghi bằng `.returning()`, không dùng `rowCount`, vì hai driver khác nhau.
- Mỗi task kết thúc khi `npm test`, `npx tsc --noEmit` và `npm run lint` đều qua, rồi commit trên nhánh `feat/shop-redesign`. Commit message có dòng `Co-Authored-By: Claude Code <noreply@anthropic.com>`.

## Review Focus

1. Khách bấm "Đặt hàng" hai lần liên tiếp hoặc mở hai tab: chỉ có một đơn chờ và chỉ giữ hàng một lần. (Task 6)
2. Khách trả tiền đúng lúc đơn hết hạn: đơn thành `paid`, không bị nhả hàng. (Task 6)
3. Giỏ hàng cũ trong localStorage theo cấu trúc cũ: món hàng còn nguyên, trang không lỗi. (Task 8)
4. Số lượng âm, bằng 0, số lẻ, hoặc rất lớn gửi thẳng tới action: bị từ chối. (Task 5)
5. Admin đổi tồn kho từ trống sang số khi có đơn đang chờ: đơn hết hạn không cộng thừa hàng. (Task 6)

## File Structure

| File | Trách nhiệm |
|---|---|
| `lib/site.ts` | Tên shop, địa chỉ web, địa chỉ gửi email |
| `server/safe-action.ts` | `publicAction`, `userAction`, `adminAction` |
| `server/auth-tokens.ts` | Mọi hàm đọc và tạo token, chỉ chạy ở server |
| `server/db-types.ts`, `server/tx.ts` | Kiểu `Db`, `RunTx`; transaction qua Neon Pool |
| `lib/order-status.ts` | Trạng thái đơn, nhãn, luật chuyển |
| `lib/stock.ts` | Quy tắc hiện tồn kho |
| `lib/pricing/quote.ts` | Tính tiền thuần, không đọc database |
| `server/orders/*.ts` | `load-quote`, `place`, `release`, `settle`, `transition`, `stripe-port`, `deps` |
| `tests/helpers/db.ts` | Database PGlite có đủ migration và dữ liệu mẫu |

---

### Task 0: Chuẩn bị (cần chủ shop)

- [ ] **Step 1:** Tạo nhánh `feat/shop-redesign` từ `main`. Commit `docs/`.
- [ ] **Step 2:** Chủ shop tạo một nhánh Neon tên `dev` và đưa connection string qua ô nhập kín. Ghi vào `.env.local` dưới tên `POSTGRES_URL`. File này đã nằm trong `.gitignore`.
- [ ] **Step 3:** Kiểm tra `POSTGRES_URL` trong `.env.local` khác `.env`, và `STRIPE_SECRET_KEY` bắt đầu bằng `sk_test_`. Chỉ in `khác/giống` và `test/live`. Nếu là `live`, dừng và xin key test.
- [ ] **Step 4:** Thêm `STRIPE_WEBHOOK_SECRET` từ `stripe listen --forward-to localhost:3000/api/stripe` vào `.env.local`. Không có Stripe CLI thì bỏ qua; trang cảm ơn vẫn chốt được đơn.

---

### Task 1: Công cụ test, tên shop, địa chỉ web

**Files:**
- Create: `vitest.config.ts`, `server/db-types.ts`, `tests/helpers/db.ts`, `tests/helpers/server-only.ts` (file trống), `lib/site.ts`, `.env.example`
- Modify: `package.json`, `drizzle.config.ts`, `app/layout.tsx`, `components/navigation/nav.tsx`, `components/navigation/logo.tsx`, `server/actions/email.ts`
- Delete: `lib/base-url.ts`
- Test: `tests/site.test.ts`, `tests/db-helper.test.ts`

**Interfaces — Produces:**
```ts
// lib/site.ts
export const SITE = { name: "Tiệm Sách Gấp Trang", shortName: "Gấp Trang",
  description: "Sách, sổ tay và đồ dùng học tập" } as const;
export function getSiteUrl(env?: Record<string, string | undefined>): string; // không có "/" ở cuối
export function getEmailFrom(env?: Record<string, string | undefined>): string; // "Tiệm Sách Gấp Trang <địa chỉ>"
// tests/helpers/db.ts
export async function createTestDb(): Promise<{ db: Db; tx: RunTx; close(): Promise<void> }>;
```

- [ ] **Step 1:** Cài `next@14.2.35 eslint-config-next@14.2.35 server-only`, và dev: `vitest @electric-sql/pglite`. Thêm script `"test": "vitest run"`.
- [ ] **Step 2:** `vitest.config.ts`: alias `@` tới gốc repo, alias `server-only` tới `tests/helpers/server-only.ts`, `environment: "node"`, `include: ["tests/**/*.test.ts"]`.
- [ ] **Step 3: Viết test lỗi**

```ts
// tests/site.test.ts
test("ưu tiên NEXT_PUBLIC_SITE_URL và bỏ gạch chéo cuối", () =>
  expect(getSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://gaptrang.vn/" })).toBe("https://gaptrang.vn"));
test("dùng địa chỉ production của Vercel khi chưa có domain", () =>
  expect(getSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app", VERCEL_ENV: "production" })).toBe("https://x.vercel.app"));
test("máy dev dùng localhost", () =>
  expect(getSiteUrl({ NODE_ENV: "development" })).toBe("http://localhost:3000"));
test("production không có địa chỉ thì báo lỗi", () =>
  expect(() => getSiteUrl({ VERCEL_ENV: "production" })).toThrow(/NEXT_PUBLIC_SITE_URL/));
test("địa chỉ gửi lấy từ EMAIL_FROM, chưa có thì dùng địa chỉ thử của Resend", () => {
  expect(getEmailFrom({ EMAIL_FROM: "a@b.vn" })).toBe("Tiệm Sách Gấp Trang <a@b.vn>");
  expect(getEmailFrom({})).toBe("Tiệm Sách Gấp Trang <onboarding@resend.dev>");
});
// tests/db-helper.test.ts
test("chạy đủ migration và rollback được", async () => {
  const { db, tx, close } = await createTestDb();
  await expect(tx(async (t) => { await t.insert(Product).values({ title: "a", description: "b", price: 1 }); throw new Error("rb"); })).rejects.toThrow("rb");
  expect(await db.select().from(Product)).toHaveLength(0);
  await close();
});
```

- [ ] **Step 4:** Chạy `npm test`. Expected: FAIL, thiếu module.
- [ ] **Step 5:** Viết `lib/site.ts`. Viết `server/db-types.ts` và `createTestDb` như sau. Helper chạy `migrate` từ `drizzle-orm/pglite/migrator` với `server/migrations`, bật `unaccent` và `pg_trgm` từ `@electric-sql/pglite/contrib/*`.

```ts
// server/db-types.ts
export type Db = PgDatabase<any, typeof schema, ExtractTablesWithRelations<typeof schema>>;
export type RunTx = <T>(fn: (tx: Db) => Promise<T>) => Promise<T>;
```

- [ ] **Step 6:** `drizzle.config.ts` dùng `MIGRATE_URL`. Biến này trống thì ném lỗi `Đặt MIGRATE_URL rõ ràng trước khi migrate`. `generate` vẫn chạy được khi thiếu nó. Như vậy không ai migrate nhầm database thật.
- [ ] **Step 7:** Thay mọi nơi dùng tên cũ và `getBaseURL` bằng `SITE`, `getSiteUrl`, `getEmailFrom`. Logo mới là SVG trong bản phác (trang giấy góc gấp, `#2453e6` và `#ffd640`) kèm chữ `Gấp Trang`. Chủ đề email: `Đặt lại mật khẩu`, `Mã đăng nhập của bạn`, `Xác nhận email`, đều kết thúc bằng ` | Gấp Trang`. `sendTwoFactorTokenEmail`, `sendVerificationEmail`, `sendPasswordResetEmail` trả `{ ok: boolean }`; Resend báo lỗi thì trả `{ ok: false }` và ghi log, không ghi token ra log.
- [ ] **Step 8:** `.env.example` liệt kê mọi tên biến code đang đọc, không có giá trị.
- [ ] **Step 9:** Chạy `npm test`, và grep `-riE "shop ?&|shopandgo|buyme|localhost:3000" app components lib server`. Expected: test PASS; grep chỉ còn `lib/site.ts` và `payment-form.tsx` (Task 8 xóa).
- [ ] **Step 10:** Commit `feat: rename shop to Gấp Trang and add test tooling`.

---

### Task 2: Quyền cho mọi action, trang và upload

**Files:**
- Create: `server/safe-action.ts`, `server/require-admin.ts`
- Modify: mọi file trong `server/actions/` có `createSafeActionClient`, `app/dashboard/add-product/get-product.ts`, `app/api/uploadthing/core.ts`, các `page.tsx` trong `app/dashboard/{analytics,products,coupon,coupon/create-coupon,add-product}`
- Test: `tests/safe-action.test.ts`, `tests/action-guard.test.ts`

**Interfaces — Produces:**
```ts
// server/safe-action.ts
export class ActionError extends Error {}
export const publicAction, userAction, adminAction; // userAction và adminAction có ctx: { userId: string; role: string; email: string }
// server/require-admin.ts
export async function requireAdmin(): Promise<Session>; // không phải admin thì redirect("/dashboard/settings"); chưa đăng nhập thì redirect("/auth/login")
```

- [ ] **Step 1: Viết test lỗi.** Mock `@/server/auth`.

```ts
test.each([[null, "Bạn cần đăng nhập"], [{ user: { id: "u1", role: "user" } }, "Bạn không có quyền làm việc này"]])
  ("adminAction từ chối %o", async (session, message) => {
    authMock.mockResolvedValue(session);
    const run = vi.fn();
    const res = await adminAction.schema(z.object({})).action(run)({});
    expect(res?.serverError).toBe(message);
    expect(run).not.toHaveBeenCalled();
  });

// tests/action-guard.test.ts: đọc mã nguồn, chặn việc quên bảo vệ
const PUBLIC = ["email-signin", "email-register", "password-reset", "new-password", "verify-email", "get-cart-quote"];
const ADMIN = ["create-product", "create-variant", "delete-product", "delete-variant", "add-discount-code", "delete-code", "toggle-active-code"];
test("chỉ safe-action.ts tạo client", () => expect(filesContaining("createSafeActionClient")).toEqual(["server/safe-action.ts"]));
test.each(ADMIN)("%s dùng adminAction", (f) => expect(read(f)).toMatch(/\badminAction\b/));
test("file dùng publicAction phải nằm trong danh sách", () => expect(actionFilesContaining("publicAction").every((f) => PUBLIC.includes(f))).toBe(true));
```

- [ ] **Step 2:** Chạy. Expected: FAIL.
- [ ] **Step 3:** Viết `safe-action.ts` bằng `createSafeActionClient({ handleServerError })` và `.use()`. `ActionError` trả đúng message. Lỗi khác ghi log và trả `Có lỗi xảy ra. Bạn thử lại nhé.`
- [ ] **Step 4:** Đổi mọi action sang đúng client. `add-review`, `settings`, `create-order`, `create-payment-intent` dùng `userAction`. `verify-discount-code` dùng `userAction` cho tới khi Task 8 xóa nó. `getProduct` là server action công khai, nên gọi `requireAdmin()` ở đầu.
- [ ] **Step 5:** Các trang admin gọi `requireAdmin()` ở dòng đầu. Bỏ `"use server"` ở đầu hai trang coupon, vì nó biến trang thành action gọi được từ ngoài.
- [ ] **Step 6:** UploadThing: `variantUploader` có `.middleware()` kiểm tra admin, `avatarUploader` kiểm tra đăng nhập. Sai thì `throw new UploadThingError("Unauthorized")`.
- [ ] **Step 7:** Các chỗ gọi `useAction` với action admin hoặc user có `onError` hiện `toast.error(error.serverError ?? "Có lỗi xảy ra. Bạn thử lại nhé.")`.
- [ ] **Step 8:** `npm test`. Expected: PASS. Commit `fix: require admin or login on every action, page and upload`.

---

### Task 3: Token, xác minh email, đăng nhập

**Files:**
- Create: `server/auth-tokens.ts`, `server/actions/verify-email.ts`
- Delete: `server/actions/tokens.ts`
- Modify: `server/actions/{email,email-register,email-signin,password-reset,new-password}.ts`, `server/auth.ts`, `components/auth/{email-verification-form,login-form,register-form,socials,auth-card}.tsx`, `app/auth/{login,register,reset}/page.tsx`
- Test: `tests/auth-tokens.test.ts`, bổ sung `tests/action-guard.test.ts`

**Interfaces — Produces:**
```ts
// server/auth-tokens.ts   (dòng đầu: import "server-only"; KHÔNG có "use server")
export async function createEmailToken(db: Db, email: string): Promise<string>;
export async function consumeEmailToken(db: Db, token: string, now: Date): Promise<{ ok: true; email: string } | { ok: false; error: string }>;
export async function createPasswordResetToken(db: Db, email: string): Promise<string>;
export async function findPasswordResetToken(db: Db, token: string, now: Date): Promise<{ id: string; email: string } | null>;
export async function createTwoFactorCode(db: Db, email: string): Promise<string>;
export async function consumeTwoFactorCode(db: Db, email: string, code: string, now: Date): Promise<boolean>;
```

- [ ] **Step 1: Viết test lỗi**

```ts
test("xác minh bằng token, không bằng email", async () => {
  const token = await createEmailToken(db, "a@x.vn");            // user a@x.vn đã có, emailVerified null
  expect((await consumeEmailToken(db, "a@x.vn", now)).ok).toBe(false);
  expect(await consumeEmailToken(db, token, now)).toEqual({ ok: true, email: "a@x.vn" });
  expect((await consumeEmailToken(db, token, now)).ok).toBe(false); // chỉ dùng một lần
});
test("token quá 1 giờ thì không dùng được", ...);                // now + 61 phút → ok: false
test("mã 2 bước chỉ dùng một lần và đúng email", ...);           // sai email → false, đúng → true, lần hai → false
test("không file 'use server' nào export hàm trả token", () =>
  expect(filesWithUseServer().filter((f) => read(f).includes("auth-tokens") && /export (const|async function) (get|find|create|generate).*Token/.test(read(f)))).toEqual([]));
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết module, chuyển mọi nơi gọi sang nó, xóa `tokens.ts`.
- [ ] **Step 4:** Link xác minh là `/auth/new-verification?token=`. `verifyEmail` (`publicAction`, input `{ token: string }`) gọi `consumeEmailToken`. Form đọc `token` và chỉ gọi một lần.
- [ ] **Step 5:** `password-reset.ts` thiếu `await` khi tìm user. Sửa, và luôn trả `Nếu email có tài khoản, bạn sẽ nhận được link đặt lại mật khẩu.` để không lộ email nào có tài khoản.
- [ ] **Step 6:** `server/auth.ts`: bỏ `allowDangerousEmailAccountLinking` ở cả hai provider. `authorize` là nơi quyết định cuối: từ chối khi `emailVerified` trống, và khi `twoFactorEnabled` thì phải có `code` hợp lệ qua `consumeTwoFactorCode`. `emailSignIn` kiểm tra mật khẩu **trước** khi gửi mã hoặc gửi lại email xác minh, và truyền `code` vào `signIn`.
- [ ] **Step 7:** Đăng ký bằng email và quên mật khẩu **luôn hiện** (chủ shop sẽ sớm nối domain gửi email). Khi hàm gửi trả `{ ok: false }`, không báo thành công giả: đăng ký và gửi lại xác minh báo `Chưa gửi được email xác nhận. Bạn thử lại sau nhé.`; mã 2 bước báo `Chưa gửi được mã đăng nhập. Bạn thử lại sau nhé.` và không bỏ qua bước 2. Quên mật khẩu vẫn trả câu chung ở Step 5, chỉ ghi log ở server.
- [ ] **Step 8:** `npm test`. Expected: PASS. Commit `fix: keep auth tokens on the server and verify email by token`.

---

### Task 4: Migration và các quy tắc thuần

**Files:**
- Modify: `server/schema.ts`; Create: `server/migrations/0017_orders_stock.sql` (sinh bằng `npx drizzle-kit generate --name orders_stock`)
- Create: `lib/order-status.ts`, `lib/stock.ts`, `lib/pricing/quote.ts`, `tests/helpers/seed.ts`
- Test: `tests/order-status.test.ts`, `tests/stock.test.ts`, `tests/quote.test.ts`

**Cột mới** (`tz` là `timestamp withTimezone`):

| Bảng | Cột |
|---|---|
| `product` | `hidden boolean not null default false` |
| `productVariants` | `hidden boolean not null default false`, `stock integer null`, `CHECK (stock IS NULL OR stock >= 0)` tên `stock_not_negative` |
| `orders` | `amount integer`, `discountAmount integer not null default 0`, `expiresAt tz`, `fingerprint text`, `recipientName text`, `phone text`, `address text`, `couponHeld boolean not null default false`, `updatedAt tz default now()` |
| `orderProduct` | `unitPrice integer`, `title text`, `variantName text`, `image text`, `reservedQuantity integer not null default 0` |

- Unique index một phần `orders_one_waiting` trên `orders(userId)` với `WHERE status = 'awaiting_payment'`.
- Khóa ngoại `orderProduct.productId` và `orderProduct.productVariantId` đổi từ `cascade` sang `restrict`.
- Drizzle 0.31 có thể không sinh `CHECK`. Khi đó thêm bằng tay vào file SQL.
- `orders.amount` là số tiền chuẩn. Code mới ghi cả `total` để code cũ vẫn đọc được. Đơn cũ có `amount` trống, nên hiển thị dùng `amount ?? Math.round(total)`.

**Interfaces — Produces:**
```ts
// lib/order-status.ts
export const ORDER_STATUSES = ["awaiting_payment","paid","shipping","completed","expired","cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABEL: Record<OrderStatus, string>; // nhãn ở spec 5.3
export function canTransition(from: OrderStatus, to: OrderStatus): boolean;
export function adminNextStatuses(from: OrderStatus): OrderStatus[]; // paid → [shipping, cancelled]; shipping → [completed, cancelled]; còn lại []
export function normalizeStatus(raw: string): OrderStatus; // "succeeded" → paid, "pending" → awaiting_payment
// lib/stock.ts
export const LOW_STOCK = 5;
export type StockView = { level: "in" | "low" | "out"; label: string };
export function stockView(stock: number | null): StockView;
// lib/pricing/quote.ts
export const MIN_ORDER = 15000; export const MAX_QUANTITY = 99;
export type CartLineInput = { variantId: number; quantity: number };
export type QuoteVariant = { variantId: number; productId: number; title: string; variantName: string; image: string | null; color: string; price: number; stock: number | null; hidden: boolean };
export type QuoteCoupon = { id: string; code: string; type: "Percented" | "Fixed"; amount: number; allProducts: boolean; productIds: number[] };
export type QuoteLineError = "NOT_FOUND" | "OUT_OF_STOCK" | "NOT_ENOUGH_STOCK";
export type QuoteLine = { variantId: number; productId: number; title: string; variantName: string; image: string | null; color: string; quantity: number; unitPrice: number; listPrice: number; maxQuantity: number; lineTotal: number; discount: number; error: QuoteLineError | null };
export type Quote = { lines: QuoteLine[]; subtotal: number; discount: number; total: number; coupon: { id: string; code: string } | null; couponError: string | null; canCheckout: boolean; blockReason: string | null };
export function computeQuote(input: { lines: CartLineInput[]; variants: QuoteVariant[]; coupon: QuoteCoupon | null; couponError?: string | null }): Quote;
```

- [ ] **Step 1: Viết test lỗi**

```ts
// stock
expect(stockView(null)).toEqual({ level: "in", label: "Còn hàng" });
expect(stockView(6).label).toBe("Còn hàng");
expect(stockView(5)).toEqual({ level: "low", label: "Còn 5" });
expect(stockView(0)).toEqual({ level: "out", label: "Hết hàng" });
// order-status
expect(canTransition("awaiting_payment", "paid")).toBe(true);
expect(canTransition("expired", "paid")).toBe(false);
expect(canTransition("completed", "cancelled")).toBe(false);
// quote: so = {price: 26000}, but = {price: 8500}
test("tổng thường", () => q([[so, 2], [but, 1]]).total === 60500);
test("giảm 10% mọi sản phẩm", () => { discount 6050; total 54450 });
test("phần lẻ của tiền giảm bị bỏ", () => /* giá 8505, 10%, số lượng 1: 850.5 */ discount === 850);
test("giảm cố định 20000 mọi sản phẩm chỉ trừ một lần", () => q([[so, 2], [but, 1]], fixedAll(20000)).total === 40500);
test("giảm cố định cho sản phẩm chọn riêng trừ một lần mỗi dòng, không âm", () =>
  /* mã Fixed 10000 cho so và but: 52000-10000 + max(0, 8500-10000) */ total === 42000);
test("coupon không áp cho món nào thì coupon null và couponError 'Mã này không áp dụng cho món nào trong giỏ'");
test("dưới 15000 thì chặn", () => { canCheckout false; blockReason "Đơn tối thiểu là 15.000 ₫" });
test("thiếu hàng: tồn 3, mua 4", () => { error "NOT_ENOUGH_STOCK"; maxQuantity 3; canCheckout false });
test("món ẩn hoặc không có thật: NOT_FOUND, không tính vào subtotal");
test("cùng variantId hai dòng được gộp thành một");
test("tồn null: maxQuantity 99");
test("giỏ rỗng: canCheckout false, blockReason 'Giỏ hàng đang trống'");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết ba module. Quy tắc giảm: `Percented` là `Math.floor(lineTotal * amount / 100)` cho từng dòng hợp lệ. `Fixed` + `allProducts` là `min(amount, subtotal)` một lần, để ở `Quote.discount`, và `QuoteLine.discount` bằng 0. Dòng lỗi không tính vào `subtotal`.
- [ ] **Step 4:** Sửa schema, sinh migration, đọc file SQL. Expected: không có `DROP COLUMN` hay `ALTER COLUMN ... TYPE`.
- [ ] **Step 5:** `tests/helpers/seed.ts` export `seedShop(db)`: user `u1`, `u2`, admin `ad`; sản phẩm Sổ (26000, hai phân loại tồn 3 và null), Bút (8500, tồn 10), Sách (90000, tồn 1); coupon `GIAM10` (10%, mọi sản phẩm, limit 1). Trả về các id.
- [ ] **Step 6:** `npm test`. Expected: PASS. Commit `feat: add stock, order snapshot columns and quote rules`.

---

### Task 5: Đọc báo giá từ database

**Files:** Create: `server/orders/load-quote.ts`, `server/actions/get-cart-quote.ts`, `types/cart-schema.ts`; Test: `tests/load-quote.test.ts`

**Interfaces — Produces:**
```ts
// types/cart-schema.ts
export const CartLinesSchema = z.array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) })).max(50);
// server/orders/load-quote.ts
export async function loadQuote(db: Db, input: { lines: CartLineInput[]; couponCode?: string | null; userId?: string | null; now: Date }): Promise<Quote>;
// server/actions/get-cart-quote.ts — publicAction, input { lines, couponCode? } → { success: Quote }
```

- [ ] **Step 1: Viết test lỗi**

```ts
test("lấy giá từ database", ...);                                  // total 60500 với seed
test.each([["đã tắt", { isActive: false }], ["hết hạn", { expiresAt: yesterday }], ["hết lượt", { limit: 1, uses: 1 }]])
  ("coupon %s bị từ chối", ...);                                   // couponError "Mã không dùng được hoặc đã hết hạn"; total không giảm
test("mã không phân biệt hoa thường và khoảng trắng ở đầu, cuối", ...); // " giam10 " vẫn dùng được
test("hàng khách tự giữ được tính là còn", ...);                    // u1 có đơn chờ giữ 1 Sách (stock 0): loadQuote cho u1 không lỗi, cho u2 là OUT_OF_STOCK
test("sản phẩm ẩn thì mọi phân loại là NOT_FOUND", ...);
test.each([0, -1, 1.5, 100])("số lượng %s bị schema từ chối", (q) => expect(CartLinesSchema.safeParse([{ variantId: 1, quantity: q }]).success).toBe(false));
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. "Hàng tự giữ": cộng `reservedQuantity` của đơn `awaiting_payment` của `userId` vào `stock`, và khi đơn đó có `couponHeld` thì trừ 1 khỏi `uses`. Giá đọc bằng `Math.round(price)`.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: quote carts from the database`.

---

### Task 6: Đặt hàng, nhả hàng, chốt đơn

**Files:** Create: `server/tx.ts`, `server/orders/{stripe-port,deps,place,release,settle,transition}.ts`; Test: `tests/orders.test.ts`, `tests/helpers/fake-stripe.ts`

**Interfaces — Produces:**
```ts
// server/tx.ts — mở Pool của neon-serverless, chạy transaction, luôn đóng Pool
export const runTx: RunTx;
// server/orders/stripe-port.ts
export interface StripePort {
  create(input: { amount: number; orderId: number }): Promise<{ id: string; clientSecret: string }>; // idempotencyKey `order-${orderId}`, currency "vnd", metadata { orderId }
  get(id: string): Promise<{ id: string; status: string; amount: number; orderId: number | null; clientSecret: string | null; receiptUrl: string | null }>;
  cancel(id: string): Promise<"canceled" | "succeeded" | "processing">;
}
export const stripePort: StripePort;
// server/orders/deps.ts
export type OrderDeps = { db: Db; tx: RunTx; stripe: StripePort; now: () => Date };
export const orderDeps: OrderDeps;
// server/orders/place.ts
export const HOLD_MINUTES = 30;
export type Shipping = { name: string; phone: string; address: string };
export type PlaceResult = { ok: true; orderId: number; clientSecret: string; amount: number } | { ok: false; message: string; quote: Quote | null; paidOrderId?: number };
export async function placeOrder(d: OrderDeps, input: { userId: string; lines: CartLineInput[]; couponCode: string | null; shipping: Shipping; expectedTotal: number }): Promise<PlaceResult>;
// server/orders/release.ts
export async function releaseOrder(d: OrderDeps, orderId: number, to: "expired" | "cancelled"): Promise<"released" | "paid" | "skipped">;
export async function releaseExpiredOrders(d: OrderDeps, limit?: number): Promise<number>; // mặc định 20
// server/orders/settle.ts
export async function settlePayment(d: OrderDeps, paymentIntentId: string): Promise<{ orderId: number; status: OrderStatus } | null>;
// server/orders/transition.ts
export async function changeOrderStatus(d: OrderDeps, orderId: number, to: OrderStatus): Promise<{ ok: boolean; message: string }>;
```

**Thuật toán `placeOrder`** (test không tự quyết định thứ tự này):

1. `releaseExpiredOrders`.
2. `fingerprint` là SHA-256 của JSON gồm các dòng đã gộp và xếp theo `variantId`, mã coupon viết hoa, và `shipping`.
3. Tìm đơn chờ của khách. Cùng `fingerprint` và `amount <= expectedTotal` → dùng lại. Chưa có `paymentIntentId` thì gọi `create` (idempotency key giữ một PI duy nhất); có rồi thì `get` lấy `clientSecret`. PI đã `succeeded` → `settlePayment` rồi trả `paidOrderId`. Bước này đứng trước báo giá, nên đơn chờ giữ được giá và hàng đã giữ.
4. `loadQuote` với `userId`. `canCheckout` false → `{ ok: false, message: quote.blockReason ?? "Một số món vừa hết hàng", quote }`. `quote.total > expectedTotal` → message `Giá vừa thay đổi. Bạn xem lại giỏ nhé.`
5. Đơn chờ khác → `releaseOrder(id, "cancelled")`. Kết quả `paid` → trả `paidOrderId` và message `Đơn trước của bạn đã thanh toán xong.` Kết quả `skipped` do Stripe đang xử lý → message `Đơn trước đang được xử lý. Bạn đợi một phút rồi thử lại nhé.`
6. Trong một transaction: thêm `orders`; với từng dòng theo `variantId` tăng dần, `UPDATE productVariants SET stock = stock - q WHERE id AND NOT hidden AND (stock IS NULL OR stock >= q) RETURNING stock`; không có dòng trả về thì ném lỗi để rollback. `reservedQuantity = q` khi `stock` khác null, ngược lại là 0. Coupon: `UPDATE ... SET uses = uses + 1` với đủ điều kiện còn hạn, còn lượt, đang bật; thêm `discountCodeOrder` và `couponHeld = true`.
7. Rollback do hết hàng → `loadQuote` lại và trả về. Vi phạm `orders_one_waiting` (mã `23505`) → chạy lại từ bước 3 một lần.
8. Gọi `stripe.create`, lưu `paymentIntentId`. Stripe lỗi → `releaseOrder(id, "cancelled")` và message `Chưa kết nối được cổng thanh toán. Bạn thử lại nhé.`

**`releaseOrder`:** hủy PI trước. `succeeded` → `settlePayment`, trả `paid`. `processing` → `skipped`. Sau đó, trong một transaction, `UPDATE orders SET status WHERE id AND status = 'awaiting_payment' RETURNING`; không có dòng thì `skipped`. Có thì cộng `reservedQuantity` vào những phân loại có `stock` khác null, đặt `reservedQuantity = 0`, và trả lượt coupon khi `couponHeld`.

**`settlePayment`:** chỉ khi PI `succeeded` và `amount` khớp `orders.amount`. Chuyển `awaiting_payment` → `paid`, lưu `receiptUrl`. Đơn đang `expired` hoặc `cancelled` mà PI đã `succeeded`: ghi `console.error` kèm `orderId`, không đổi trạng thái. Đơn cũ (`amount` trống) được bỏ qua phần so số tiền.

**`changeOrderStatus`:** dùng `adminNextStatuses`. Sang `cancelled` thì cộng lại kho và coupon như trên, message nhắc `Nhớ hoàn tiền trên Stripe.`

- [ ] **Step 1: Viết test lỗi** (dùng `seedShop` và `fakeStripe()` nhớ trạng thái từng PI)

```ts
test("đặt hàng giữ kho và lưu giá lúc mua");            // tồn Bút 10 → 8; orderProduct.unitPrice 8500; expiresAt = now + 30 phút
test("người thứ hai không mua được món cuối");          // u1 mua Sách (tồn 1) ok; u2 → ok false, quote.lines[0].error "OUT_OF_STOCK"
test("thiếu một món thì không giữ món nào");            // lines: Bút 1 (đủ) và Sách 1 bị giảm tồn về 0 ngay trong tx → tồn Bút vẫn 10, không có đơn
test("bấm hai lần chỉ có một đơn, giữ một lần");        // Promise.all hai placeOrder giống nhau → cùng orderId, tồn giảm một lần, fakeStripe có 1 PI
test("đổi số lượng thì đơn cũ cancelled và hàng tính đúng"); // Bút 2 rồi Bút 5 → tồn 5, PI cũ canceled
test("đơn cũ của chính khách không báo hết hàng");      // Sách tồn 1: đặt, đổi địa chỉ, đặt lại → ok true
test("giá tăng sau khi khách xem thì không tạo đơn");   // expectedTotal 17000, giá mới 18000 → ok false, quote.total 18000
test("coupon còn 1 lượt: đơn chờ giữ lượt, hết hạn trả lại"); // uses 0 → 1 → 0
test("đơn hết hạn nhả kho đúng một lần");               // chạy releaseExpiredOrders hai lần → tồn 10
test("PI đã succeeded khi hết hạn thì đơn thành paid"); // tồn không được cộng lại
test("settlePayment chạy hai lần cho cùng kết quả");    // paid, uses không tăng thêm
test("tồn null lúc đặt, admin đặt thành 10, đơn hết hạn"); // tồn vẫn 10
test("hủy đơn paid cộng lại kho; hủy đơn cũ thì không"); // đơn cũ có reservedQuantity 0
test("Stripe lỗi khi tạo PI thì kho và coupon trở lại như cũ");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết các module theo thuật toán trên.
- [ ] **Step 4:** `npm test`. Expected: PASS. Commit `feat: hold stock and create orders before payment`.

---

### Task 7: Webhook, tồn kho mới, cron

**Files:** Modify: `app/api/stripe/route.ts`; Create: `app/api/stock/route.ts`, `app/api/cron/release-orders/route.ts`, `vercel.json`; Test: `tests/routes.test.ts`

**Interfaces — Produces:** `GET /api/stock?variants=1,2` → `{ stock: Record<string, number | null> }`, `Cache-Control: no-store`, tối đa 50 id, id sai → 400.

- [ ] **Step 1: Viết test lỗi:** webhook chữ ký sai → 400 và không gọi `settlePayment`; `payment_intent.succeeded` → gọi `settlePayment(pi.id)` một lần; `settlePayment` ném lỗi → 500 để Stripe gửi lại; cron thiếu hoặc sai `Authorization: Bearer ${CRON_SECRET}` → 401; cron khi `CRON_SECRET` trống → 401; `/api/stock?variants=abc` → 400.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết. Webhook không còn tự tăng `uses`. `/api/stock` gọi `releaseExpiredOrders` trước khi đọc; lỗi nhả hàng chỉ ghi log, vẫn trả tồn kho.
- [ ] **Step 4:** `vercel.json`: `{ "crons": [{ "path": "/api/cron/release-orders", "schedule": "0 19 * * *" }] }`.
- [ ] **Step 5:** `npm test`. Expected: PASS. Commit `feat: settle orders from webhook and release expired holds`.

---

### Task 8: Giỏ hàng và trang thanh toán

**Files:**
- Modify: `lib/client-store.ts`, `components/cart/{add-cart,cart-drawer,cart-items,payment-form,payment}.tsx`, `components/navigation/nav.tsx`
- Create: `lib/use-cart-quote.ts`, `server/actions/place-order.ts`, `app/thanh-toan/page.tsx`, `app/thanh-toan/hoan-tat/page.tsx`, `components/checkout/{checkout-form,order-summary,clear-cart}.tsx`, `components/checkout/stripe-errors.ts`
- Delete: `server/actions/{create-order,create-payment-intent,verify-discount-code}.ts`, `types/{order-schema,payment-intent-schema}.ts`, `components/cart/{cart-message,cart-progress,order-confirmed}.tsx`
- Test: `tests/client-store.test.ts`, `tests/stripe-errors.test.ts`

**Interfaces — Produces:**
```ts
// lib/client-store.ts — persist name "cart-storage", version 1, partialize chỉ { lines }
export type CartState = { lines: CartLineInput[]; cartOpen: boolean; setCartOpen(v: boolean): void;
  add(variantId: number, quantity: number): void; setQuantity(variantId: number, quantity: number): void; // 0 thì xóa, trần 99
  remove(variantId: number): void; clear(): void };
export function migrateCart(state: unknown, version: number): { lines: CartLineInput[] };
export const cartCount: (s: CartState) => number; // tổng số lượng
// lib/use-cart-quote.ts
export function useCartQuote(couponCode?: string): { quote: Quote | null; loading: boolean; failed: boolean; retry(): void }; // chờ 250ms, bỏ kết quả cũ đến muộn
// server/actions/place-order.ts — userAction, input { lines, couponCode, shipping, expectedTotal } → { success: { orderId, clientSecret, amount } } | { error, quote, paidOrderId }
// stripe-errors.ts
export function stripeErrorMessage(code?: string, declineCode?: string): string;
```

- [ ] **Step 1: Viết test lỗi**

```ts
test("giữ món trong giỏ cũ", () => expect(migrateCart({ cart: [{ id: 30, price: 26000, variant: { variantId: 59, quantity: 2 } }], cartOpen: true }, 0)).toEqual({ lines: [{ variantId: 59, quantity: 2 }] }));
test.each([null, {}, { cart: "x" }, { cart: [{ variant: null }] }])("dữ liệu hỏng %o thành giỏ rỗng", (s) => expect(migrateCart(s, 0)).toEqual({ lines: [] }));
test("cartOpen không được lưu", ...);
test("cartCount cộng số lượng", ...); // 2 + 1 = 3
expect(stripeErrorMessage("card_declined", "insufficient_funds")).toBe("Thẻ không đủ số dư. Bạn thử thẻ khác nhé.");
expect(stripeErrorMessage("expired_card")).toBe("Thẻ đã hết hạn. Bạn thử thẻ khác nhé.");
expect(stripeErrorMessage(undefined)).toBe("Chưa thanh toán được. Bạn thử lại nhé.");
```

- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết store, hook, action và hàm lỗi.
- [ ] **Step 4:** Ngăn kéo giỏ hiện dữ liệu từ `useCartQuote`: ảnh, tên, đơn giá, số lượng (trần `maxQuantity`), lỗi từng dòng (`Hết hàng`, `Chỉ còn N`), tổng, và nút `Thanh toán` tới `/thanh-toan`. Có dòng lỗi thì khóa nút và hiện `Cập nhật giỏ`, nút này đặt số lượng về mức còn lại hoặc xóa món hết. Báo giá lỗi mạng thì hiện `Chưa tải được giá` và `Thử lại`; món trong giỏ vẫn còn. Giao diện đẹp để giai đoạn 3; ở đây chỉ cần không tràn ngang ở 390px.
- [ ] **Step 5:** `/thanh-toan`: chưa đăng nhập → `/auth/login?callbackUrl=/thanh-toan`, và đăng nhập xong phải quay lại đúng trang. `callbackUrl` chỉ nhận đường dẫn bắt đầu bằng `/` và không bắt đầu bằng `//`. Trang có coupon, `AddressElement` (`mode: "shipping"`, `allowedCountries: ["VN"]`, `fields.phone: "always"`), `PaymentElement` và tóm tắt đơn. `Elements` dùng `mode: "payment"`, `currency: "vnd"`, `amount: quote.total`, `locale: "vi"`, và `elements.update({ amount })` khi tổng đổi.
- [ ] **Step 6:** Khi gửi: `elements.submit()` → `placeOrder` → `elements.update({ amount })` → `stripe.confirmPayment` với `return_url: ${window.location.origin}/thanh-toan/hoan-tat`. Nút khóa trong lúc chạy và ghi `Đang xử lý…`. `paidOrderId` thì chuyển tới `/dashboard/orders`. Lỗi có `quote` thì hiện lại giỏ mới.
- [ ] **Step 7:** `/thanh-toan/hoan-tat` (server, `force-dynamic`): đọc `payment_intent`, gọi `settlePayment`, và chỉ hiện đơn khi `order.userId` là người đang đăng nhập. `paid` → cảm ơn, mã đơn, `<ClearCart />`. PI `processing` → `Ngân hàng đang xử lý. Bạn không cần trả lại lần nữa.` Khác → `Đơn chưa được thanh toán` và link `/thanh-toan`.
- [ ] **Step 8:** `npm test`; grep `localhost:3000`, `newPrice`, `createPaymentIntent` trong `app components server`. Expected: PASS và không còn kết quả. Commit `feat: checkout page with server prices`.

---

### Task 9: Admin sửa tồn kho và ẩn hàng

**Files:**
- Create: `server/catalog/guards.ts`, `server/actions/{set-stock,set-hidden}.ts`, `app/dashboard/products/{stock-cell,stock-filter}.tsx`
- Modify: `types/variant-schema.ts`, `server/actions/{create-variant,delete-product,delete-variant}.ts`, `app/dashboard/products/{page,columns,data-table,product-variants}.tsx`, `app/page.tsx`, `app/products/[slug]/page.tsx`, `components/cart/add-cart.tsx`
- Test: `tests/stock-admin.test.ts`

**Interfaces — Produces:**
```ts
// adminAction
setStock({ variantId: number, stock: number | null })            // int 0..100000 hoặc null
setHidden({ kind: "product" | "variant", id: number, hidden: boolean })
// server/catalog/guards.ts
export async function hasOrders(db: Db, target: { productId: number } | { variantId: number }): Promise<boolean>;
```

- [ ] **Step 1: Viết test lỗi:** `hasOrders` đúng cho sản phẩm và phân loại đã bán; schema từ chối `-1`, `1.5`, và nhận `null`; `VariantSchema` coi ô tồn kho trống là `null`, không phải `0`.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết.
- [ ] **Step 4:** Bảng sản phẩm: mỗi phân loại có tên, ô tồn kho sửa tại chỗ (Enter để lưu, Escape để bỏ), nút ẩn hiện. Bộ lọc `Tất cả / Sắp hết / Hết hàng / Đang ẩn`. Ô trống có placeholder `Chưa theo dõi`.
- [ ] **Step 5:** Xóa mục đã có đơn → `{ error: "Mục này đã có đơn hàng nên không xóa được. Bạn có thể ẩn nó." }`. Sửa phân loại không được làm mất `stock` và `hidden`.
- [ ] **Step 6:** Trang chủ và trang sản phẩm bỏ qua mục ẩn; mục ẩn → 404. Trang sản phẩm lấy `/api/stock` khi mở, hiện `stockView`, khóa nút mua khi `out`, và giới hạn bộ chọn số lượng.
- [ ] **Step 7:** `npm test`. Expected: PASS. Commit `feat: manage stock and hide products`.

---

### Task 10: Trang đơn hàng

**Files:**
- Create: `app/dashboard/manage-orders/page.tsx`, `app/dashboard/manage-orders/order-row.tsx`, `server/actions/set-order-status.ts`, `server/orders/list.ts`, `components/orders/{status-badge,order-lines}.tsx`
- Modify: `app/dashboard/orders/page.tsx`, `app/dashboard/layout.tsx`, `app/dashboard/analytics/page.tsx`
- Test: `tests/order-list.test.ts`

**Interfaces — Produces:** `listOrders(db, { status?: OrderStatus; page: number }): Promise<{ orders: OrderListItem[]; total: number }>` với 20 đơn mỗi trang, mới nhất trước. `setOrderStatus` là `adminAction`, input `{ orderId, to }`, gọi `changeOrderStatus`.

- [ ] **Step 1: Viết test lỗi:** lọc `paid` có cả đơn cũ `succeeded`; phân trang trả đúng `total`; đơn cũ không có `unitPrice` thì trả `null`, không lấy giá hiện tại.
- [ ] **Step 2:** Chạy. Expected: FAIL. **Step 3:** Viết.
- [ ] **Step 4:** Trang admin: lọc theo trạng thái trong URL `?status=`, mặc định `paid` (việc cần làm). Mỗi đơn có mã, giờ `Asia/Ho_Chi_Minh`, người nhận, điện thoại, địa chỉ, các món, tổng, nút trạng thái tiếp theo. Hủy cần hộp xác nhận nêu mã đơn và nhắc hoàn tiền.
- [ ] **Step 5:** Trang đơn của khách dùng giá đã lưu và nhãn mới. Đơn chờ có link `Thanh toán tiếp` tới `/thanh-toan`. Analytics chỉ tính đơn `paid`, `shipping`, `completed` và `succeeded` cũ, dùng `unitPrice` khi có.
- [ ] **Step 6:** `npm test`. Expected: PASS. Commit `feat: let admins manage every order`.

---

### Task 11: Đơn cũ và kiểm tra cả giai đoạn

**Files:** Create: `scripts/migrate-old-orders.ts`, `scripts/race-last-item.ts`; Modify: `package.json` (dev: `tsx`)

- [ ] **Step 1:** `migrate-old-orders.ts` đọc `MIGRATE_URL`. In bảng `id, trạng thái cũ, trạng thái Stripe, trạng thái mới`. `succeeded` → `paid`. `pending` → hỏi Stripe: `succeeded` → `paid`, còn lại → `expired`. PI không tìm thấy thì in ra và giữ nguyên. Chỉ ghi khi có `--apply`. Chạy lần hai phải báo 0 thay đổi.
- [ ] **Step 2:** `race-last-item.ts` từ chối chạy khi URL giống `POSTGRES_URL` trong `.env`. Nó tạo một phân loại tồn 1, chạy 10 `placeOrder` cùng lúc của 10 user thử qua Neon thật với `fakeStripe`, rồi dọn dữ liệu. Expected: `1 thành công, 9 hết hàng, tồn 0`.
- [ ] **Step 3:** Trên nhánh `dev`: migrate, chạy hai script. Ghi kết quả vào báo cáo task.
- [ ] **Step 4:** `npm run build`, rồi đi hết luồng ở 390px và 1440px bằng thẻ `4242 4242 4242 4242`: mua thành công; thẻ `4000 0000 0000 9995` báo không đủ số dư rồi trả lại bằng thẻ đúng; đóng tab ngay sau khi trả rồi mở lại trang cảm ơn, đơn vẫn `paid`; người dùng thường mở `/dashboard/manage-orders` bị chuyển đi.
- [ ] **Step 5:** Commit `chore: add order migration and stock race scripts`.

**Lên production (chỉ khi chủ shop đồng ý):** sao lưu bằng nhánh Neon → migrate → deploy → chạy `migrate-old-orders` xem trước → `--apply`. Biến cần có trên Vercel: `STRIPE_WEBHOOK_SECRET`, `CRON_SECRET`, System Environment Variables, và `EMAIL_FROM` (cần domain đã xác minh ở Resend). Webhook Stripe phải trỏ tới `/api/stripe` ở địa chỉ mới. Google và GitHub OAuth phải cho phép địa chỉ callback mới.

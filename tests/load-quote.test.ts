import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  Product,
  flashSale,
  flashSaleItem,
  discountCode,
  discountCodeOrder,
  discountCodeProduct,
  orderProduct,
  orders,
  productVariants,
  variantsImages,
} from "@/server/schema";
import { CartLinesSchema } from "@/types/cart-schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const state = vi.hoisted(() => ({ db: undefined as unknown }));
const auth = vi.hoisted(() => vi.fn());
vi.mock("@/server", () => ({
  get db() {
    return state.db;
  },
}));
vi.mock("@/server/auth", () => ({ auth }));

import { getCartQuote } from "@/server/actions/get-cart-quote";
import { loadQuote } from "@/server/orders/load-quote";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  state.db = t.db;
  shop = await seedShop(t.db);
  auth.mockReset();
});
afterEach(() => t.close());

const now = new Date("2026-12-22T10:00:00Z");
const yesterday = new Date("2026-12-21T10:00:00Z");
const NOT_USABLE = "Mã không dùng được hoặc đã hết hạn";

/** 2 × Sổ and 1 × Bút: 60500. */
const cart = () => [
  { variantId: shop.variants.soLimited, quantity: 2 },
  { variantId: shop.variants.but, quantity: 1 },
];
const quote = (input: Partial<Parameters<typeof loadQuote>[1]> = {}) =>
  loadQuote(t.db, { lines: cart(), now, ...input });
const setCoupon = (values: Partial<typeof discountCode.$inferInsert>) =>
  t.db
    .update(discountCode)
    .set(values)
    .where(eq(discountCode.id, shop.couponId));

/** u1 has one order that holds the only Sách. */
async function holdSach(
  values: Partial<typeof orders.$inferInsert> = {},
  reservedQuantity = 1
) {
  const [order] = await t.db
    .insert(orders)
    .values({
      userId: "u1",
      status: "awaiting_payment",
      total: 90000,
      ...values,
    })
    .returning();
  await t.db.insert(orderProduct).values({
    orderId: order.id,
    productId: shop.products.sach,
    productVariantId: shop.variants.sach,
    quantity: 1,
    reservedQuantity,
  });
  await t.db
    .update(productVariants)
    .set({ stock: 0 })
    .where(eq(productVariants.id, shop.variants.sach));
  return order;
}
const sachLine = () => [{ variantId: shop.variants.sach, quantity: 1 }];

test("lấy giá từ database", async () => {
  const result = await quote();
  expect(result).toMatchObject({
    subtotal: 60500,
    discount: 0,
    total: 60500,
    coupon: null,
    couponError: null,
    canCheckout: true,
  });
  expect(result.lines[0]).toMatchObject({
    productId: shop.products.so,
    title: "Sổ",
    variantName: "Xanh",
    color: "#0000ff",
    image: null,
    unitPrice: 26000,
    maxQuantity: 3,
  });
});

test("giá lẻ được làm tròn", async () => {
  await t.db
    .update(Product)
    .set({ price: 26000.6 })
    .where(eq(Product.id, shop.products.so));
  expect((await quote()).lines[0].unitPrice).toBe(26001);
});

test("ảnh là ảnh đứng đầu theo thứ tự", async () => {
  const image = (url: string, order: number) => ({
    url,
    order,
    size: 1,
    name: url,
    variantId: shop.variants.soLimited,
  });
  await t.db
    .insert(variantsImages)
    .values([image("sau.jpg", 2), image("dau.jpg", 1)]);
  expect((await quote()).lines[0].image).toBe("dau.jpg");
});

test("giỏ rỗng", async () => {
  expect(await quote({ lines: [] })).toMatchObject({
    lines: [],
    canCheckout: false,
    blockReason: "Giỏ hàng đang trống",
  });
});

test("mã dùng được thì giảm giá", async () => {
  expect(await quote({ couponCode: "GIAM10" })).toMatchObject({
    total: 54450,
    discount: 6050,
    coupon: { id: shop.couponId, code: "GIAM10" },
    couponError: null,
  });
});

test("mã cho sản phẩm chọn riêng chỉ giảm dòng đó", async () => {
  await setCoupon({
    allProducts: false,
    discountType: "Fixed",
    discountAmount: 5000,
  });
  await t.db
    .insert(discountCodeProduct)
    .values({ discountCodeId: shop.couponId, productId: shop.products.but });
  const result = await quote({ couponCode: "GIAM10" });
  expect(result.lines.map((l) => l.discount)).toEqual([0, 5000]);
  expect(result.total).toBe(55500);
});

test.each([
  ["đã tắt", { isActive: false }],
  ["hết hạn", { expiresAt: yesterday }],
  ["hết lượt", { limit: 1, uses: 1 }],
])("coupon %s bị từ chối", async (_, values) => {
  await setCoupon(values);
  expect(await quote({ couponCode: "GIAM10" })).toMatchObject({
    coupon: null,
    couponError: NOT_USABLE,
    discount: 0,
    total: 60500,
  });
});

test("mã không có thật bị từ chối", async () => {
  expect((await quote({ couponCode: "KHONGCO" })).couponError).toBe(NOT_USABLE);
});

test.each([undefined, null, "", "   "])("mã %j là không dùng mã", async (c) => {
  expect(await quote({ couponCode: c })).toMatchObject({
    coupon: null,
    couponError: null,
  });
});

test("mã còn hạn, còn lượt, không giới hạn lượt đều dùng được", async () => {
  await setCoupon({ expiresAt: now, limit: null, uses: 50 });
  expect((await quote({ couponCode: "GIAM10" })).total).toBe(54450);
});

test("mã không phân biệt hoa thường và khoảng trắng ở đầu, cuối", async () => {
  expect((await quote({ couponCode: " giam10 " })).total).toBe(54450);
  await setCoupon({ code: " Giam10 " });
  expect((await quote({ couponCode: "GIAM10" })).total).toBe(54450);
});

test("hai mã chỉ khác hoa thường: mã trùng khớp hoàn toàn thắng", async () => {
  await t.db.insert(discountCode).values({
    code: "giam10",
    discountAmount: 20,
    discountType: "Percented",
    allProducts: true,
  });
  expect((await quote({ couponCode: "GIAM10" })).discount).toBe(6050);
  expect((await quote({ couponCode: " giam10 " })).discount).toBe(12100);
});

test("hàng khách tự giữ được tính là còn", async () => {
  // A hold past its deadline still holds the stock until the order is closed.
  await holdSach({ expiresAt: yesterday });
  const own = await quote({ lines: sachLine(), userId: "u1" });
  expect(own.lines[0]).toMatchObject({ error: null, maxQuantity: 1 });

  for (const userId of ["u2", null]) {
    const other = await quote({ lines: sachLine(), userId });
    expect(other.lines[0].error).toBe("OUT_OF_STOCK");
  }
});

test.each(["pending", "paid", "expired", "cancelled"])(
  "đơn %s không tính là đang giữ hàng",
  async (status) => {
    await holdSach({ status, couponHeld: true });
    const result = await quote({ lines: sachLine(), userId: "u1" });
    expect(result.lines[0].error).toBe("OUT_OF_STOCK");
  }
);

test("chỉ số lượng đã giữ thật được cộng lại", async () => {
  await holdSach({}, 0);
  const result = await quote({ lines: sachLine(), userId: "u1" });
  expect(result.lines[0].error).toBe("OUT_OF_STOCK");
});

test("tồn null vẫn là chưa theo dõi khi khách đang giữ", async () => {
  await holdSach();
  await t.db.update(productVariants).set({ stock: null });
  const result = await quote({ lines: sachLine(), userId: "u1" });
  expect(result.lines[0].maxQuantity).toBe(99);
});

test("lượt mã khách tự giữ được tính là còn", async () => {
  const order = await holdSach({ couponHeld: true });
  await t.db
    .insert(discountCodeOrder)
    .values({ orderId: order.id, discountCodeId: shop.couponId });
  await setCoupon({ limit: 1, uses: 1 });

  const own = await quote({ couponCode: "GIAM10", userId: "u1" });
  expect(own.total).toBe(54450);
  const other = await quote({ couponCode: "GIAM10", userId: "u2" });
  expect(other.couponError).toBe(NOT_USABLE);
});

test.each([
  ["đơn không giữ mã", false, true],
  ["đơn giữ mã khác", true, false],
])("%s thì không trả lại lượt", async (_, couponHeld, linked) => {
  const order = await holdSach({ couponHeld });
  const [other] = await t.db
    .insert(discountCode)
    .values({ code: "KHAC", discountAmount: 1, discountType: "Percented" })
    .returning();
  await t.db.insert(discountCodeOrder).values({
    orderId: order.id,
    discountCodeId: linked ? shop.couponId : other.id,
  });
  await setCoupon({ limit: 1, uses: 1 });
  const result = await quote({ couponCode: "GIAM10", userId: "u1" });
  expect(result.couponError).toBe(NOT_USABLE);
});

test("sản phẩm ẩn thì mọi phân loại là NOT_FOUND", async () => {
  await t.db
    .update(Product)
    .set({ hidden: true })
    .where(eq(Product.id, shop.products.so));
  const result = await quote({
    lines: [
      { variantId: shop.variants.soLimited, quantity: 1 },
      { variantId: shop.variants.soUntracked, quantity: 1 },
    ],
  });
  expect(result.lines.map((l) => l.error)).toEqual(["NOT_FOUND", "NOT_FOUND"]);
});

test("phân loại ẩn là NOT_FOUND", async () => {
  await t.db
    .update(productVariants)
    .set({ hidden: true })
    .where(eq(productVariants.id, shop.variants.soLimited));
  const result = await quote();
  expect(result.lines.map((l) => l.error)).toEqual(["NOT_FOUND", null]);
});

test("đọc được trong transaction", async () => {
  const result = await t.tx((tx) =>
    loadQuote(tx, { lines: cart(), couponCode: "GIAM10", now })
  );
  expect(result.total).toBe(54450);
});

test.each([0, -1, 1.5, 100])("số lượng %s bị schema từ chối", (quantity) => {
  expect(CartLinesSchema.safeParse([{ variantId: 1, quantity }]).success).toBe(
    false
  );
});

test("schema nhận tối đa 50 dòng", () => {
  const lines = (length: number) =>
    Array.from({ length }, () => ({ variantId: 1, quantity: 99 }));
  expect(CartLinesSchema.safeParse(lines(50)).success).toBe(true);
  expect(CartLinesSchema.safeParse(lines(51)).success).toBe(false);
});

test("action: khách chưa đăng nhập vẫn có báo giá, giá gửi kèm bị bỏ", async () => {
  auth.mockResolvedValue(null);
  const res = await getCartQuote({
    lines: cart().map((line) => ({ ...line, price: 1 })),
    couponCode: "GIAM10",
  });
  expect(res?.data?.success.total).toBe(54450);
});

test("action: lấy userId từ phiên đăng nhập, không từ input", async () => {
  await holdSach();
  auth.mockResolvedValue(null);
  const guest = await getCartQuote({ lines: sachLine(), userId: "u1" } as never);
  expect(guest?.data?.success.lines[0].error).toBe("OUT_OF_STOCK");
  auth.mockResolvedValue({ user: { id: "u1" } });
  const own = await getCartQuote({ lines: sachLine() });
  expect(own?.data?.success.lines[0].error).toBeNull();
});

test.each(["paid", "expired", "cancelled"])(
  "đơn %s không trả lại lượt mã",
  async (status) => {
    const order = await holdSach({ status, couponHeld: true });
    await t.db
      .insert(discountCodeOrder)
      .values({ orderId: order.id, discountCodeId: shop.couponId });
    await setCoupon({ limit: 1, uses: 1 });
    const result = await quote({ couponCode: "GIAM10", userId: "u1" });
    expect(result.couponError).toBe(NOT_USABLE);
  }
);

test("variantId lớn hơn int32 bị schema từ chối", () => {
  const parse = (variantId: number) =>
    CartLinesSchema.safeParse([{ variantId, quantity: 1 }]).success;
  expect(parse(2147483647)).toBe(true);
  expect(parse(2147483648)).toBe(false);
});

test("tên phân loại là label khách thấy, không phải tên kho", async () => {
  await t.db
    .update(productVariants)
    .set({ label: "  Xanh dương " })
    .where(eq(productVariants.id, shop.variants.soLimited));
  await t.db
    .update(productVariants)
    .set({ label: "   " })
    .where(eq(productVariants.id, shop.variants.but));
  const { lines } = await quote();
  expect(lines.map((line) => line.variantName)).toEqual(["Xanh dương", "Đen"]);
});

test("cho giỏ biết sản phẩm chỉ có một phân loại đang bán", async () => {
  const flags = async () => (await quote()).lines.map((l) => l.soleVariant);
  expect(await flags()).toEqual([false, true]);
  await t.db
    .update(productVariants)
    .set({ hidden: true })
    .where(eq(productVariants.id, shop.variants.soUntracked));
  expect(await flags()).toEqual([true, true]);
});

/** Sổ (26000) is on sale for 20000 from 09:00 to 11:00 with 2 slots. */
async function saleOnSo(slots: number | null = 2, taken = 0) {
  const [row] = await t.db
    .insert(flashSale)
    .values({
      name: "Giáng sinh",
      startsAt: new Date("2026-12-22T09:00:00Z"),
      endsAt: new Date("2026-12-22T11:00:00Z"),
    })
    .returning();
  const [item] = await t.db
    .insert(flashSaleItem)
    .values({
      saleId: row.id,
      productId: shop.products.so,
      salePrice: 20000,
      slots,
      taken,
    })
    .returning();
  return item;
}
const soLine = (quantity: number) => [
  { variantId: shop.variants.soLimited, quantity },
];

test("flash sale đang chạy thì lấy giá sale từ database", async () => {
  const item = await saleOnSo();
  const { lines, total } = await quote({ lines: soLine(2) });
  expect(lines[0]).toMatchObject({
    unitPrice: 20000,
    listPrice: 26000,
    sale: { itemId: item.id },
  });
  expect(total).toBe(40000);
});

test("đợt đã tắt hoặc đã qua giờ thì giá gốc", async () => {
  const item = await saleOnSo();
  await t.db.update(flashSale).set({ active: false });
  expect((await quote({ lines: soLine(1) })).lines[0].unitPrice).toBe(26000);
  await t.db.update(flashSale).set({ active: true });
  const later = new Date("2026-12-22T11:00:00Z");
  expect(
    (await quote({ lines: soLine(1), now: later })).lines[0].unitPrice
  ).toBe(26000);
  expect(item.id).toBeGreaterThan(0);
});

test("hết suất thì về giá gốc, còn 1 suất mà mua 2 thì báo thiếu suất", async () => {
  await saleOnSo(2, 2);
  expect((await quote({ lines: soLine(1) })).lines[0].unitPrice).toBe(26000);
  await t.db.update(flashSaleItem).set({ taken: 1 });
  const { lines } = await quote({ lines: soLine(2) });
  expect(lines[0]).toMatchObject({ error: "NOT_ENOUGH_SLOTS", maxQuantity: 1 });
});

test("suất khách tự giữ trong đơn chờ được tính là còn", async () => {
  const item = await saleOnSo(2, 2);
  const [order] = await t.db
    .insert(orders)
    .values({ userId: "u1", status: "awaiting_payment", total: 40000 })
    .returning();
  await t.db.insert(orderProduct).values({
    orderId: order.id,
    productId: shop.products.so,
    productVariantId: shop.variants.soLimited,
    quantity: 2,
    reservedQuantity: 2,
    flashSaleItemId: item.id,
    flashReserved: 2,
  });
  const own = await quote({ lines: soLine(2), userId: "u1" });
  expect(own.lines[0]).toMatchObject({ unitPrice: 20000, error: null });
  const other = await quote({ lines: soLine(1), userId: "u2" });
  expect(other.lines[0].unitPrice).toBe(26000);
});

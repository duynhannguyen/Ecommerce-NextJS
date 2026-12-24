import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { formatDateTime } from "@/lib/format-date";
import { customerOrderState } from "@/lib/order-status";
import {
  listOrders,
  listUserOrders,
  parseOrderPage,
  parseOrderStatus,
} from "@/server/orders/list";
import {
  Product,
  discountCodeOrder,
  orderProduct,
  orders,
  variantsImages,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
});
afterEach(() => t.close());

const day = (n: number) => new Date(Date.UTC(2026, 0, n));

async function addOrder(
  values: Partial<typeof orders.$inferInsert> = {}
): Promise<number> {
  const [order] = await t.db
    .insert(orders)
    .values({
      userId: "u1",
      status: "paid",
      total: 17000,
      created: day(1),
      ...values,
    })
    .returning({ id: orders.id });
  return order.id;
}

const addLine = (
  orderId: number,
  values: Partial<typeof orderProduct.$inferInsert> = {}
) =>
  t.db.insert(orderProduct).values({
    orderId,
    productId: shop.products.but,
    productVariantId: shop.variants.but,
    quantity: 2,
    ...values,
  });

const idsOf = (result: { orders: { id: number }[] }) =>
  result.orders.map((order) => order.id);

test("lọc paid có cả đơn cũ succeeded", async () => {
  const paid = await addOrder({ status: "paid", created: day(2) });
  const old = await addOrder({ status: "succeeded", created: day(1) });
  await addOrder({ status: "shipping" });
  await addOrder({ status: "pending" });

  const result = await listOrders(t.db, { status: "paid", page: 1 });

  expect(idsOf(result)).toEqual([paid, old]);
  expect(result.total).toBe(2);
  expect(result.orders.map((order) => order.status)).toEqual(["paid", "paid"]);
});

test("lọc chờ thanh toán có cả trạng thái lạ, đúng như nhãn", async () => {
  const waiting = await addOrder({ status: "awaiting_payment" });
  const old = await addOrder({ status: "pending" });
  await addOrder({ status: "succeeded" });
  await addOrder({ status: "expired" });

  const result = await listOrders(t.db, {
    status: "awaiting_payment",
    page: 1,
  });

  expect(idsOf(result)).toEqual([old, waiting]);
  for (const order of result.orders) {
    expect(order.status).toBe("awaiting_payment");
  }
});

test("không lọc thì lấy hết, mới nhất trước, cùng giờ thì id lớn trước", async () => {
  const a = await addOrder({ status: "paid", created: day(1) });
  const b = await addOrder({ status: "cancelled", created: day(3) });
  const c = await addOrder({ status: "pending", created: day(1) });

  const result = await listOrders(t.db, { page: 1 });

  expect(idsOf(result)).toEqual([b, c, a]);
});

test("20 đơn mỗi trang; total đếm đơn, không đếm dòng", async () => {
  const ids: number[] = [];
  for (let i = 1; i <= 23; i++) {
    const id = await addOrder({ created: day(i) });
    await addLine(id);
    await addLine(id);
    ids.unshift(id);
  }

  const first = await listOrders(t.db, { page: 1 });
  const second = await listOrders(t.db, { page: 2 });

  expect(first.total).toBe(23);
  expect(idsOf(first)).toEqual(ids.slice(0, 20));
  expect(idsOf(second)).toEqual(ids.slice(20));
  expect(second.total).toBe(23);
  expect(second.page).toBe(2);
});

test("trang quá cuối thì trả trang cuối", async () => {
  for (let i = 1; i <= 21; i++) await addOrder({ created: day(i) });

  const result = await listOrders(t.db, { page: 99 });

  expect(result.page).toBe(2);
  expect(result.orders).toHaveLength(1);
});

test("không có đơn thì trang 1 rỗng", async () => {
  expect(await listOrders(t.db, { page: 5 })).toEqual({
    orders: [],
    total: 0,
    page: 1,
  });
});

test("đơn cũ không có unitPrice thì null, không lấy giá hiện tại", async () => {
  const id = await addOrder({ status: "succeeded", total: 16999.6 });
  await addLine(id);

  const [order] = (await listOrders(t.db, { page: 1 })).orders;

  expect(order.amount).toBe(17000);
  expect(order.lines).toEqual([
    expect.objectContaining({
      unitPrice: null,
      title: "Bút",
      variantName: "Đen",
      variantId: shop.variants.but,
      image: null,
      quantity: 2,
    }),
  ]);
});

test("ảnh, tên và giá đã lưu được ưu tiên hơn sản phẩm hiện tại", async () => {
  await t.db.insert(variantsImages).values([
    { variantId: shop.variants.but, url: "b", size: 1, name: "b", order: 1 },
    { variantId: shop.variants.but, url: "a", size: 1, name: "a", order: 0 },
  ]);
  const snapshot = await addOrder({ amount: 16000, created: day(2) });
  await addLine(snapshot, {
    unitPrice: 8000,
    title: "Bút cũ",
    variantName: "Đen cũ",
    image: "saved",
  });
  const old = await addOrder({ created: day(1) });
  await addLine(old);
  await t.db
    .update(Product)
    .set({ price: 99000 })
    .where(eq(Product.id, shop.products.but));

  const [first, second] = (await listOrders(t.db, { page: 1 })).orders;

  expect(first.amount).toBe(16000);
  expect(first.lines[0]).toMatchObject({
    unitPrice: 8000,
    title: "Bút cũ",
    variantName: "Đen cũ",
    image: "saved",
  });
  expect(second.lines[0]).toMatchObject({ unitPrice: null, image: "a" });
});

test("không trả dòng user: không có mật khẩu", async () => {
  await addOrder();

  const [order] = (await listOrders(t.db, { page: 1 })).orders;

  expect(order.account).toEqual({ name: null, email: "u1@example.com" });
  expect(JSON.stringify(order)).not.toMatch(/password|customerId|userId/);
});

test("khách chỉ thấy đơn của mình, kèm mã giảm giá", async () => {
  const mine = await addOrder({ userId: "u1" });
  await addOrder({ userId: "u2" });
  await t.db
    .insert(discountCodeOrder)
    .values({ orderId: mine, discountCodeId: shop.couponId });

  const result = await listUserOrders(t.db, "u1");

  expect(result.map((order) => order.id)).toEqual([mine]);
  expect(result[0].coupon).toBe("GIAM10");
});

test.each([
  [undefined, "paid"],
  ["", "paid"],
  ["all", undefined],
  ["shipping", "shipping"],
  ["succeeded", "paid"],
  ["toString", "paid"],
  [["shipping"], "paid"],
])("?status=%j", (value, expected) =>
  expect(parseOrderStatus(value)).toBe(expected)
);

test.each([
  [undefined, 1],
  ["3", 3],
  ["0", 1],
  ["-2", 1],
  ["1.5", 1],
  ["1e3", 1],
  ["abc", 1],
  [["2"], 1],
])("?page=%j", (value, expected) =>
  expect(parseOrderPage(value)).toBe(expected)
);

test("đơn chờ còn hạn thì được thanh toán tiếp", () => {
  const now = day(2);
  expect(customerOrderState("awaiting_payment", day(3), now)).toEqual({
    status: "awaiting_payment",
    canPay: true,
  });
  expect(customerOrderState("awaiting_payment", day(1), now)).toEqual({
    status: "expired",
    canPay: false,
  });
  expect(customerOrderState("awaiting_payment", now, now).canPay).toBe(false);
  expect(customerOrderState("awaiting_payment", null, now).canPay).toBe(false);
  expect(customerOrderState("pending", day(3), now).canPay).toBe(false);
  expect(customerOrderState("succeeded", day(1), now)).toEqual({
    status: "paid",
    canPay: false,
  });
});

test("giờ luôn theo Việt Nam", () => {
  const text = formatDateTime(new Date("2026-01-01T20:30:00Z"));
  expect(text).toContain("03:30");
  // 2 January: already the next day in Vietnam.
  expect(text).toMatch(/(^|\D)2 thg 1, 2026/);
});

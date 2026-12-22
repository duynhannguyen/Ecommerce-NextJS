import { afterEach, beforeEach, expect, test } from "vitest";
import { listRecentSales, listRevenue } from "@/server/orders/revenue";
import { orderProduct, orders, users } from "@/server/schema";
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
  values: Partial<typeof orders.$inferInsert> = {},
  lines = 1
) {
  const [order] = await t.db
    .insert(orders)
    .values({
      userId: "u1",
      status: "paid",
      total: 10000,
      created: day(10),
      ...values,
    })
    .returning({ id: orders.id });
  for (let i = 0; i < lines; i++) {
    await t.db.insert(orderProduct).values({
      orderId: order.id,
      productId: shop.products.but,
      productVariantId: shop.variants.but,
      quantity: 1,
    });
  }
  return order.id;
}

test("đơn 3 dòng chỉ tính một lần", async () => {
  await addOrder({ amount: 30000 }, 3);

  expect(await listRevenue(t.db, day(1))).toEqual([
    { date: day(10), revenue: 30000 },
  ]);
});

test("chỉ tính đơn đã trả tiền; đơn cũ làm tròn total", async () => {
  await addOrder({ status: "paid", amount: 1 });
  await addOrder({ status: "shipping", amount: 2 });
  await addOrder({ status: "completed", amount: 3 });
  await addOrder({ status: "succeeded", total: 3.6 });
  for (const status of [
    "awaiting_payment",
    "pending",
    "expired",
    "cancelled",
  ]) {
    await addOrder({ status, userId: "u2", amount: 100 });
  }

  const revenue = await listRevenue(t.db, day(1));

  expect(revenue.map((item) => item.revenue).sort()).toEqual([1, 2, 3, 4]);
});

test("không giới hạn 10 đơn, bỏ đơn trước mốc", async () => {
  for (let i = 0; i < 12; i++) await addOrder({ amount: 1000 }, 0);
  await addOrder({ amount: 9999, created: day(1) });

  expect(await listRevenue(t.db, day(5))).toHaveLength(12);
});

test("10 dòng bán gần nhất, chỉ của đơn đã trả, không lộ dòng user", async () => {
  await t.db.update(users).set({ name: "An", password: "hash" });
  const older = await addOrder({ created: day(1) }, 8);
  const newer = await addOrder({ created: day(2) }, 4);
  await addOrder({ status: "cancelled", created: day(3) }, 2);

  const sales = await listRecentSales(t.db);

  expect(sales.map((sale) => sale.orderId)).toEqual([
    ...Array(4).fill(newer),
    ...Array(6).fill(older),
  ]);
  expect(sales[0]).toEqual({
    id: expect.any(Number),
    orderId: newer,
    variantId: shop.variants.but,
    customer: { name: "An", image: null },
    title: "Bút",
    variantName: "Đen",
    image: null,
    unitPrice: null,
    quantity: 1,
  });
});

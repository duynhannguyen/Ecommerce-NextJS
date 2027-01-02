import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { OrderDeps } from "@/server/orders/deps";
import { placeOrder } from "@/server/orders/place";
import { releaseExpiredOrders, releaseOrder } from "@/server/orders/release";
import { changeOrderStatus } from "@/server/orders/transition";
import {
  flashSale,
  flashSaleItem,
  orderProduct,
  orders,
  productVariants,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

vi.mock("stripe", () => ({ default: class {} }));

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let clock: Date;
let d: OrderDeps;
let itemId: number;

const shipping = { name: "An", phone: "0900000000", address: "1 Lê Lợi" };

/** Sổ (26000) sells at 20000 from 09:00 to 11:00, with 3 slots. */
beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  clock = new Date("2026-12-22T10:00:00Z");
  d = { db: t.db, tx: t.tx, stripe: fakeStripe(), now: () => clock };
  const [sale] = await t.db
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
      saleId: sale.id,
      productId: shop.products.so,
      salePrice: 20000,
      slots: 3,
    })
    .returning();
  itemId = item.id;
});
afterEach(() => t.close());

const so = (quantity: number, variant = shop.variants.soLimited) => ({
  variantId: variant,
  quantity,
});
const place = (userId: string, lines: ReturnType<typeof so>[], extra = {}) =>
  placeOrder(d, {
    userId,
    lines,
    couponCode: null,
    shipping,
    expectedTotal: 1_000_000,
    ...extra,
  });
const taken = async () =>
  (await t.db.select().from(flashSaleItem).where(eq(flashSaleItem.id, itemId)))[0]
    .taken;
const stockOf = async (id: number) =>
  (await t.db.select().from(productVariants).where(eq(productVariants.id, id)))[0]
    .stock;

describe("giữ suất", () => {
  test("đặt hàng giữ suất cùng lúc với kho", async () => {
    const result = await place("u1", [so(2)]);
    expect(result).toMatchObject({ ok: true, amount: 40000 });
    expect(await taken()).toBe(2);
    expect(await stockOf(shop.variants.soLimited)).toBe(1);
    const [line] = await t.db.select().from(orderProduct);
    expect(line).toMatchObject({
      unitPrice: 20000,
      listPrice: 26000,
      flashSaleItemId: itemId,
      flashReserved: 2,
    });
  });

  test("hai phân loại chung một giới hạn suất", async () => {
    const result = await place("u1", [
      so(2),
      so(2, shop.variants.soUntracked),
    ]);
    expect(result.ok).toBe(false);
    expect(await taken()).toBe(0);
    expect(await t.db.select().from(orders)).toHaveLength(0);
  });

  test("suất cuối chỉ thuộc về một người; người kia không mất kho", async () => {
    await place("u1", [so(2, shop.variants.soUntracked)]);
    const stockBefore = await stockOf(shop.variants.soLimited);

    // Two customers priced the cart when 1 slot was left.
    const results = await Promise.all([
      place("u2", [so(1)], { expectedTotal: 20000 }),
      place("ad", [so(1)], { expectedTotal: 20000 }),
    ]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await taken()).toBe(3);
    const loser = results.find((r) => !r.ok);
    expect(loser).toMatchObject({ ok: false });
    expect(await stockOf(shop.variants.soLimited)).toBe(stockBefore! - 1);
  });

  test("không giới hạn suất thì không bị chặn", async () => {
    await t.db.update(flashSaleItem).set({ slots: null });
    expect((await place("u1", [so(3, shop.variants.soUntracked)])).ok).toBe(true);
    expect((await place("u2", [so(3, shop.variants.soUntracked)])).ok).toBe(true);
  });
});

describe("trả suất", () => {
  test("đơn hết hạn hoặc bị hủy trả lại suất đúng một lần", async () => {
    await place("u1", [so(2)]);
    clock = new Date(clock.getTime() + 31 * 60_000);
    expect(await releaseExpiredOrders(d)).toBe(1);
    expect(await releaseExpiredOrders(d)).toBe(0);
    expect(await taken()).toBe(0);
    const [line] = await t.db.select().from(orderProduct);
    expect(line.flashReserved).toBe(0);
  });

  test("hai lần nhả cùng lúc chỉ trả suất một lần", async () => {
    const first = await place("u1", [so(1)]);
    await place("u2", [so(1)]);
    if (!first.ok) throw new Error(first.message);
    await Promise.all([
      releaseOrder(d, first.orderId, "cancelled"),
      releaseOrder(d, first.orderId, "cancelled"),
    ]);
    expect(await taken()).toBe(1);
  });

  test("admin hủy đơn đã thanh toán thì suất được trả", async () => {
    const result = await place("u1", [so(2)]);
    if (!result.ok) throw new Error(result.message);
    await t.db.update(orders).set({ status: "paid" });
    expect((await changeOrderStatus(d, result.orderId, "cancelled")).ok).toBe(true);
    expect(await taken()).toBe(0);
  });

  test("đợt bị xóa khi đơn đang chờ: nhả đơn không lỗi", async () => {
    const result = await place("u1", [so(2)]);
    if (!result.ok) throw new Error(result.message);
    await t.db.delete(flashSale);
    expect(await releaseOrder(d, result.orderId, "cancelled")).toBe("released");
    const [line] = await t.db.select().from(orderProduct);
    expect(line).toMatchObject({ flashSaleItemId: null, flashReserved: 0 });
    expect(await stockOf(shop.variants.soLimited)).toBe(3);
  });
});

describe("đợt đổi trong lúc mua", () => {
  test("đợt kết thúc trước khi đặt: expectedTotal cũ thì không tạo đơn", async () => {
    clock = new Date("2026-12-22T11:00:00Z");
    const result = await place("u1", [so(1)], { expectedTotal: 20000 });
    expect(result).toMatchObject({ ok: false });
    if (result.ok) return;
    expect(result.quote?.total).toBe(26000);
    expect(await t.db.select().from(orders)).toHaveLength(0);
    expect(await taken()).toBe(0);
  });

  test("đợt kết thúc trong lúc chờ: thử trả lại vẫn dùng đơn cũ và giá sale", async () => {
    const first = await place("u1", [so(1)], { expectedTotal: 20000 });
    if (!first.ok) throw new Error(first.message);
    // The sale ends 5 minutes in, and the hold lasts 30.
    await t.db
      .update(flashSale)
      .set({ endsAt: new Date("2026-12-22T10:05:00Z") });
    clock = new Date("2026-12-22T10:10:00Z");
    // The customer sees 26000 now, so the check sends the new total.
    const again = await place("u1", [so(1)], { expectedTotal: 26000 });
    expect(again).toMatchObject({ ok: true, orderId: first.orderId, amount: 20000 });
  });

  test("đợt kết thúc giữa báo giá và giữ suất thì rollback, trả báo giá mới", async () => {
    const deps: OrderDeps = {
      ...d,
      tx: async (fn) => {
        // The sale ends after the quote, before the transaction.
        await t.db
          .update(flashSale)
          .set({ endsAt: new Date("2026-12-22T09:30:00Z") });
        return t.tx(fn);
      },
    };
    const result = await placeOrder(deps, {
      userId: "u1",
      lines: [so(1)],
      couponCode: null,
      shipping,
      expectedTotal: 20000,
    });
    expect(result).toMatchObject({ ok: false });
    if (result.ok) return;
    expect(result.quote?.total).toBe(26000);
    expect(await stockOf(shop.variants.soLimited)).toBe(3);
    expect(await taken()).toBe(0);
    expect(await t.db.select().from(orders)).toHaveLength(0);
  });

  test("đợt bị tắt khi đơn đang chờ: đơn vẫn nhả được", async () => {
    const result = await place("u1", [so(1)]);
    if (!result.ok) throw new Error(result.message);
    await t.db.update(flashSale).set({ active: false });
    expect(await releaseOrder(d, result.orderId, "expired")).toBe("released");
    expect(await taken()).toBe(0);
    expect(
      (await t.db.select().from(orders).orderBy(asc(orders.id)))[0].status
    ).toBe("expired");
  });
});

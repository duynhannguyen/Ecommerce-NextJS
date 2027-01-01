import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { computeQuote, type QuoteCoupon } from "@/lib/pricing/quote";
import { getFreeConfirmation } from "@/server/orders/confirmation";
import type { OrderDeps } from "@/server/orders/deps";
import { placeOrder } from "@/server/orders/place";
import { releaseExpiredOrders } from "@/server/orders/release";
import { changeOrderStatus } from "@/server/orders/transition";
import { discountCode, orders, productVariants } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let stripe: ReturnType<typeof fakeStripe>;
let d: OrderDeps;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  stripe = fakeStripe();
  d = {
    db: t.db,
    tx: t.tx,
    stripe,
    now: () => new Date("2026-12-31T10:00:00Z"),
  };
  await t.db.insert(discountCode).values({
    code: "FREE",
    discountAmount: 100,
    discountType: "Percented",
    allProducts: true,
    limit: 5,
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const place = (input: Partial<Parameters<typeof placeOrder>[1]> = {}) =>
  placeOrder(d, {
    userId: "u1",
    lines: [{ variantId: shop.variants.but, quantity: 2 }],
    couponCode: "FREE",
    shipping: { name: "An", phone: "0900000000", address: "1 Lê Lợi" },
    expectedTotal: 0,
    ...input,
  });
async function placed(input: Parameters<typeof place>[0] = {}) {
  const result = await place(input);
  if (!result.ok) throw new Error(result.message);
  return result;
}
const allOrders = () => t.db.select().from(orders);
const stock = async () =>
  (
    await t.db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, shop.variants.but))
  )[0].stock;
const uses = async () =>
  (
    await t.db.select().from(discountCode).where(eq(discountCode.code, "FREE"))
  )[0].uses;

const coupon: QuoteCoupon = {
  id: "c",
  code: "FREE",
  type: "Percented",
  amount: 100,
  allProducts: true,
  productIds: [],
};
const quoteOf = (price: number, code: QuoteCoupon | null) =>
  computeQuote({
    lines: [{ variantId: 1, quantity: 1 }],
    variants: [
      {
        variantId: 1,
        productId: 10,
        title: "Món",
        variantName: "Xanh",
        image: null,
        color: "#000000",
        price,
        stock: null,
        hidden: false,
      },
    ],
    coupon: code,
  });

test("mã trừ hết tiền thì được đặt đơn", () => {
  expect(quoteOf(59000, coupon)).toMatchObject({
    total: 0,
    canCheckout: true,
    blockReason: null,
  });
});

test("còn lại 1 ₫ tới 14.999 ₫ thì vẫn chặn", () => {
  const fixed = { ...coupon, type: "Fixed" as const, amount: 58999 };
  expect(quoteOf(59000, fixed)).toMatchObject({
    total: 1,
    canCheckout: false,
  });
});

test("giá 0 ₫ mà không có mã thì vẫn chặn", () => {
  expect(quoteOf(0, null).canCheckout).toBe(false);
});

test("đơn 0 ₫ lưu là đã trả, giữ kho và lượt mã, không gọi Stripe", async () => {
  const result = await placed();
  expect(result).toMatchObject({ amount: 0, clientSecret: null });
  expect(await allOrders()).toEqual([
    expect.objectContaining({
      id: result.orderId,
      status: "paid",
      amount: 0,
      discountAmount: 17000,
      expiresAt: null,
      paymentIntentId: null,
      couponHeld: true,
    }),
  ]);
  expect(stripe.intents.size).toBe(0);
  expect(await stock()).toBe(8);
  expect(await uses()).toBe(1);
  await releaseExpiredOrders(d);
  expect(await stock()).toBe(8);
});

test("gửi lại đơn 0 ₫ không tạo đơn thứ hai", async () => {
  const first = await placed();
  expect(await place()).toMatchObject({
    ok: false,
    paidOrderId: first.orderId,
    cartPaid: true,
  });
  expect(await allOrders()).toHaveLength(1);
});

test("hai yêu cầu cùng lúc chỉ tạo một đơn 0 ₫", async () => {
  // The other request commits after this one looked for a paid order.
  let pending = true;
  d = {
    ...d,
    tx: async (fn) => {
      if (pending) {
        pending = false;
        await placed();
      }
      return t.tx(fn);
    },
  };
  const result = await place();
  expect(result).toMatchObject({ ok: false, cartPaid: true });
  expect(await allOrders()).toHaveLength(1);
  expect(await stock()).toBe(8);
  expect(await uses()).toBe(1);
});

const USED = "Bạn đã dùng mã này cho một đơn 0 ₫ rồi.";
const other = { name: "An", phone: "0900000000", address: "2 Lê Lợi" };

test("mỗi tài khoản chỉ có một đơn 0 ₫ cho mỗi mã, kể cả khi đổi giỏ", async () => {
  await placed();
  const again = await place({ shipping: other });
  expect(again).toMatchObject({
    ok: false,
    quote: { coupon: null, couponError: USED, discount: 0, total: 17000 },
  });
  expect(await allOrders()).toHaveLength(1);
  expect(await uses()).toBe(1);
  expect((await placed({ userId: "u2" })).amount).toBe(0);
});

test("đơn 0 ₫ bị hủy thì dùng lại mã được", async () => {
  const { orderId } = await placed();
  await changeOrderStatus(d, orderId, "cancelled");
  expect((await placed({ shipping: other })).amount).toBe(0);
});

test("đã có đơn 0 ₫ thì mã vẫn giảm được một phần cho đơn khác", async () => {
  await t.db
    .update(discountCode)
    .set({ discountType: "Fixed", discountAmount: 17000 })
    .where(eq(discountCode.code, "FREE"));
  await placed();
  const lines = [{ variantId: shop.variants.sach, quantity: 1 }];
  expect(await placed({ lines, expectedTotal: 73000 })).toMatchObject({
    amount: 73000,
  });
});

test("hai yêu cầu cùng lúc với hai giỏ khác nhau chỉ có một đơn 0 ₫", async () => {
  let pending = true;
  d = {
    ...d,
    tx: async (fn) => {
      if (pending) {
        pending = false;
        await placed();
      }
      return t.tx(fn);
    },
  };
  expect(await place({ shipping: other })).toMatchObject({
    ok: false,
    message: USED,
  });
  expect(await allOrders()).toHaveLength(1);
  expect(await stock()).toBe(8);
  expect(await uses()).toBe(1);
});

test("đơn đang chờ trả tiền được thay bằng đơn 0 ₫", async () => {
  const waiting = await placed({ couponCode: null, expectedTotal: 17000 });
  await placed();
  expect(stripe.intents.get(`pi_${waiting.orderId}`)!.status).toBe("canceled");
  expect((await allOrders()).map((o) => o.status).sort()).toEqual([
    "cancelled",
    "paid",
  ]);
  expect(await stock()).toBe(8);
});

test("trang cảm ơn chỉ hiện đơn 0 ₫ của đúng chủ đơn", async () => {
  const { orderId } = await placed();
  const id = String(orderId);
  expect(await getFreeConfirmation(d, "u1", id)).toEqual({
    view: "paid",
    orderId,
  });
  for (const [user, value] of [["u2", id], ["u1", "abc"], ["u1", "999999"]]) {
    expect(await getFreeConfirmation(d, user, value)).toEqual({
      view: "unpaid",
    });
  }
});

test("trang cảm ơn không nhận đơn có thu tiền qua mã đơn", async () => {
  const waiting = await placed({ couponCode: null, expectedTotal: 17000 });
  await t.db.update(orders).set({ status: "paid" });
  expect(
    await getFreeConfirmation(d, "u1", String(waiting.orderId))
  ).toEqual({ view: "unpaid" });
});

test("hủy đơn 0 ₫ trả kho và lượt mã, không nhắc hoàn tiền", async () => {
  const { orderId } = await placed();
  expect(await changeOrderStatus(d, orderId, "cancelled")).toEqual({
    ok: true,
    message: "Đã hủy đơn.",
  });
  expect(await stock()).toBe(10);
  expect(await uses()).toBe(0);
});

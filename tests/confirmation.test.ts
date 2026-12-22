import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getConfirmation } from "@/server/orders/confirmation";
import type { OrderDeps } from "@/server/orders/deps";
import { placeOrder } from "@/server/orders/place";
import { orders } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

let t: Awaited<ReturnType<typeof createTestDb>>;
let stripe: ReturnType<typeof fakeStripe>;
let d: OrderDeps;
let orderId: number;
let intentId: string;

beforeEach(async () => {
  t = await createTestDb();
  const shop = await seedShop(t.db);
  stripe = fakeStripe();
  d = { db: t.db, tx: t.tx, stripe, now: () => new Date() };
  const result = await placeOrder(d, {
    userId: "u1",
    lines: [{ variantId: shop.variants.but, quantity: 2 }],
    couponCode: null,
    shipping: { name: "An", phone: "0900000000", address: "1 Lê Lợi" },
    expectedTotal: 17000,
  });
  if (!result.ok) throw new Error(result.message);
  orderId = result.orderId;
  intentId = `pi_${orderId}`;
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const statusOf = async () =>
  (await t.db.select().from(orders).where(eq(orders.id, orderId)))[0].status;

test("thẻ đã trả thì chốt đơn", async () => {
  stripe.setStatus(intentId, "succeeded");
  expect(await getConfirmation(d, "u1", intentId)).toEqual({
    view: "paid",
    orderId,
    justPaid: true,
  });
  expect(await statusOf()).toBe("paid");
});

test("đơn đã đi tiếp thì vẫn cảm ơn nhưng không xóa giỏ", async () => {
  await t.db.update(orders).set({ status: "shipping" });
  expect(await getConfirmation(d, "u1", intentId)).toEqual({
    view: "paid",
    orderId,
    justPaid: false,
  });
});

test("ngân hàng đang xử lý", async () => {
  stripe.setStatus(intentId, "processing");
  expect(await getConfirmation(d, "u1", intentId)).toEqual({
    view: "processing",
  });
});

test.each([undefined, "", "pi_khong_co", ["pi_1"]])(
  "payment_intent %j thì chưa thanh toán",
  async (value) =>
    expect(await getConfirmation(d, "u1", value)).toEqual({ view: "unpaid" })
);

test("đơn của người khác: không hiện gì, không đổi gì", async () => {
  stripe.setStatus(intentId, "succeeded");
  const get = vi.spyOn(stripe, "get");

  expect(await getConfirmation(d, "u2", intentId)).toEqual({ view: "unpaid" });

  expect(get).not.toHaveBeenCalled();
  expect(await statusOf()).toBe("awaiting_payment");
});

test("Stripe lỗi thì không nói là chưa thanh toán", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(stripe, "get").mockRejectedValue(new Error("down"));
  expect(await getConfirmation(d, "u1", intentId)).toEqual({ view: "unknown" });
});

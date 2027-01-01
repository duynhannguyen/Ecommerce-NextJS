import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { placeOrder } from "@/server/actions/place-order";
import type { OrderDeps } from "@/server/orders/deps";
import { discountCode, orders } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

// Stripe sends the receipt of a paid order. Nobody did for an order of 0 ₫.
const deps = vi.hoisted(() => ({}) as OrderDeps);
vi.mock("@/server/orders/deps", () => ({ orderDeps: deps }));
vi.mock("@/server/auth", () => ({
  auth: async () => ({
    user: { id: "u1", role: "user", email: "khach@b.vn" },
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const later = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock("@vercel/functions", () => ({
  waitUntil: (work: Promise<unknown>) => later.push(work),
}));
const sendFreeOrderEmail = vi.hoisted(() => vi.fn());
vi.mock("@/server/actions/email", () => ({ sendFreeOrderEmail }));

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  Object.assign(deps, {
    db: t.db,
    tx: t.tx,
    stripe: fakeStripe(),
    now: () => new Date("2026-12-31T10:00:00Z"),
  });
  await t.db.insert(discountCode).values({
    code: "FREE",
    discountAmount: 100,
    discountType: "Percented",
    allProducts: true,
  });
  later.length = 0;
  sendFreeOrderEmail.mockReset().mockResolvedValue({ ok: true });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const buy = async (couponCode: string | null) => {
  const result = await placeOrder({
    lines: [{ variantId: shop.variants.but, quantity: 2 }],
    couponCode,
    shipping: { name: "An", phone: "0900000000", address: "1 Lê Lợi" },
    expectedTotal: 1_000_000,
  });
  await Promise.all(later);
  return result?.data;
};

test("đơn 0 ₫ gửi một email với các món của đơn", async () => {
  const data = await buy("FREE");
  const [line] = await t.db.query.orderProduct.findMany();
  expect(sendFreeOrderEmail.mock.calls).toEqual([
    [
      "khach@b.vn",
      data!.success!.orderId,
      [{ title: line.title, variantName: line.variantName, quantity: 2 }],
    ],
  ]);
  // The same cart again is not a second order.
  await buy("FREE");
  expect(sendFreeOrderEmail).toHaveBeenCalledTimes(1);
});

test("đơn có thu tiền thì không gửi: khách nhận biên lai của Stripe", async () => {
  expect((await buy(null))!.success).toBeTruthy();
  expect(sendFreeOrderEmail).not.toHaveBeenCalled();
});

test("email lỗi thì đơn vẫn được lưu, và log không có email của khách", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  sendFreeOrderEmail.mockRejectedValue(new Error("khach@b.vn"));
  expect((await buy("FREE"))!.success).toBeTruthy();
  expect(await t.db.select().from(orders)).toHaveLength(1);
  expect(log).toHaveBeenCalled();
  expect(JSON.stringify(log.mock.calls)).not.toContain("khach@b.vn");
});

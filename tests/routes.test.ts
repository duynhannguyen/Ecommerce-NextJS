import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import * as cron from "@/app/api/cron/release-orders/route";
import * as stockRoute from "@/app/api/stock/route";
import * as webhook from "@/app/api/stripe/route";
import type { OrderDeps } from "@/server/orders/deps";
import { placeOrder } from "@/server/orders/place";
import { releaseExpiredOrders } from "@/server/orders/release";
import { settlePayment } from "@/server/orders/settle";
import { discountCode, orders, Product, productVariants } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

// The routes use the real order functions, on PGlite and the fake Stripe.
const deps = vi.hoisted(() => ({}) as OrderDeps);
vi.mock("@/server/orders/deps", () => ({ orderDeps: deps }));
vi.mock("@/server/orders/settle", async (original) => {
  const actual = await original<typeof import("@/server/orders/settle")>();
  return { settlePayment: vi.fn(actual.settlePayment) };
});
const waitUntil = vi.hoisted(() => vi.fn());
vi.mock("@vercel/functions", () => ({ waitUntil }));
vi.mock("@/server/orders/release", async (original) => {
  const actual = await original<typeof import("@/server/orders/release")>();
  return {
    ...actual,
    releaseExpiredOrders: vi.fn(actual.releaseExpiredOrders),
  };
});

const WEBHOOK_SECRET = "whsec_test_only";
const CRON_SECRET = "cron-test-only";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let stripe: ReturnType<typeof fakeStripe>;
let clock: Date;
let errors: ReturnType<typeof vi.spyOn>;
let logs: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  stripe = fakeStripe();
  clock = new Date("2026-12-22T10:00:00Z");
  Object.assign(deps, { db: t.db, tx: t.tx, stripe, now: () => clock });
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_not_a_real_key");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", WEBHOOK_SECRET);
  vi.stubEnv("CRON_SECRET", CRON_SECRET);
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
  logs = vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  await t.close();
});

/** u1 buys 2 × Bút with the coupon. */
async function placed() {
  const result = await placeOrder(deps, {
    userId: "u1",
    lines: [{ variantId: shop.variants.but, quantity: 2 }],
    couponCode: "GIAM10",
    shipping: { name: "An", phone: "0900000000", address: "1 Lê Lợi" },
    expectedTotal: 1_000_000,
  });
  if (!result.ok) throw new Error(result.message);
  const [order] = await t.db
    .select()
    .from(orders)
    .where(eq(orders.id, result.orderId));
  return order;
}
const orderStatus = async (id: number) =>
  (await t.db.select().from(orders).where(eq(orders.id, id)))[0].status;
const later = () => {
  clock = new Date(clock.getTime() + 31 * 60_000);
};

function event(type: string, id: string, secret = WEBHOOK_SECRET) {
  const payload = JSON.stringify({
    id: "evt_1",
    object: "event",
    type,
    data: { object: { id, object: "payment_intent" } },
  });
  const signature = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  return new NextRequest("http://shop.test/api/stripe", {
    method: "POST",
    body: payload,
    headers: { "stripe-signature": signature },
  });
}
const succeeded = (id: string, secret?: string) =>
  event("payment_intent.succeeded", id, secret);

describe("POST /api/stripe", () => {
  test("marks the order paid and leaves the coupon count alone", async () => {
    const order = await placed();
    const id = order.paymentIntentId!;
    stripe.setStatus(id, "succeeded");

    const response = await webhook.POST(succeeded(id));

    expect(response.status).toBe(200);
    expect(settlePayment).toHaveBeenCalledTimes(1);
    expect(settlePayment).toHaveBeenCalledWith(deps, id);
    expect(await orderStatus(order.id)).toBe("paid");
    const [coupon] = await t.db
      .select()
      .from(discountCode)
      .where(eq(discountCode.id, shop.couponId));
    expect(coupon.uses).toBe(1);
  });

  test("refuses a wrong signature without Stripe's message", async () => {
    const response = await webhook.POST(succeeded("pi_1", "whsec_other"));

    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Invalid signature");
    expect(settlePayment).not.toHaveBeenCalled();
  });

  test("refuses a request with no signature", async () => {
    const request = new NextRequest("http://shop.test/api/stripe", {
      method: "POST",
      body: "{}",
    });

    expect((await webhook.POST(request)).status).toBe(400);
    expect(settlePayment).not.toHaveBeenCalled();
  });

  test.each(["STRIPE_WEBHOOK_SECRET", "STRIPE_SECRET_KEY"])(
    "answers 500 and logs when %s is not set",
    async (name) => {
      vi.stubEnv(name, "");

      const response = await webhook.POST(succeeded("pi_1"));

      expect(response.status).toBe(500);
      expect(settlePayment).not.toHaveBeenCalled();
      expect(errors).toHaveBeenCalledTimes(1);
    }
  );

  test("accepts a payment that has no order, and logs its id", async () => {
    const response = await webhook.POST(succeeded("pi_unknown"));

    expect(response.status).toBe(200);
    expect(errors).toHaveBeenCalledWith(expect.any(String), {
      paymentIntentId: "pi_unknown",
    });
  });

  test("ignores other events without a log", async () => {
    const response = await webhook.POST(event("charge.updated", "ch_1"));

    expect(response.status).toBe(200);
    expect(settlePayment).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    expect(logs).not.toHaveBeenCalled();
  });

  test("answers 500 so that Stripe sends the event again", async () => {
    const order = await placed();
    const id = order.paymentIntentId!;
    stripe.failures.get = 1;

    const response = await webhook.POST(succeeded(id));

    expect(response.status).toBe(500);
    expect(errors).toHaveBeenCalledWith(expect.any(String), {
      paymentIntentId: id,
      type: "Error",
      code: undefined,
    });
  });
  test("answers 500 when Stripe does not have the payment", async () => {
    const order = await placed();
    const id = order.paymentIntentId!;
    stripe.intents.delete(id);

    const response = await webhook.POST(succeeded(id));

    expect(response.status).toBe(500);
    expect(await orderStatus(order.id)).toBe("awaiting_payment");
    expect(errors).toHaveBeenCalledWith(expect.any(String), {
      orderId: order.id,
    });
  });

  test("answers 500 when the paid amount differs", async () => {
    const order = await placed();
    const id = order.paymentIntentId!;
    stripe.setStatus(id, "succeeded");
    stripe.intents.get(id)!.amount += 1;

    const response = await webhook.POST(succeeded(id));

    expect(response.status).toBe(500);
    expect(await orderStatus(order.id)).toBe("awaiting_payment");
  });

  test("accepts a second event for a paid order", async () => {
    const order = await placed();
    const id = order.paymentIntentId!;
    stripe.setStatus(id, "succeeded");
    await webhook.POST(succeeded(id));

    const response = await webhook.POST(succeeded(id));

    expect(response.status).toBe(200);
    expect(await orderStatus(order.id)).toBe("paid");
  });
});

const runCron = (authorization?: string) =>
  cron.GET(
    new NextRequest("http://shop.test/api/cron/release-orders", {
      headers: authorization ? { authorization } : {},
    })
  );

describe("GET /api/cron/release-orders", () => {
  test.each([
    ["no header", undefined],
    ["a wrong secret", "Bearer wrong"],
    ["a wrong secret of the same length", `Bearer ${"x".repeat(14)}`],
    ["the secret without Bearer", CRON_SECRET],
  ])("refuses %s", async (_, authorization) => {
    const order = await placed();
    later();
    vi.mocked(releaseExpiredOrders).mockClear();

    expect((await runCron(authorization)).status).toBe(401);
    expect(releaseExpiredOrders).not.toHaveBeenCalled();
    expect(await orderStatus(order.id)).toBe("awaiting_payment");
  });

  test.each([undefined, "Bearer ", "Bearer undefined"])(
    "refuses %j when CRON_SECRET is empty",
    async (authorization) => {
      vi.stubEnv("CRON_SECRET", "");

      expect((await runCron(authorization)).status).toBe(401);
      expect(releaseExpiredOrders).not.toHaveBeenCalled();
    }
  );

  test("releases expired orders and answers with the number only", async () => {
    const order = await placed();
    later();

    const response = await runCron(`Bearer ${CRON_SECRET}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ released: 1 });
    expect(await orderStatus(order.id)).toBe("expired");
    // The default limit.
    expect(releaseExpiredOrders).toHaveBeenCalledWith(
      deps,
      undefined,
      expect.any(Set)
    );
  });

  test("runs on Node, is never cached and may take 60 seconds", () => {
    expect(cron).toMatchObject({
      runtime: "nodejs",
      dynamic: "force-dynamic",
      maxDuration: 60,
    });
  });
});

const getStock = (query: string) =>
  stockRoute.GET(new NextRequest(`http://shop.test/api/stock${query}`));

describe("GET /api/stock", () => {
  test("answers with the stock of each variant, uncached", async () => {
    const { soLimited, soUntracked } = shop.variants;

    const response = await getStock(`?variants=${soLimited},${soUntracked}`);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      stock: { [soLimited]: 3, [soUntracked]: null },
    });
    expect(releaseExpiredOrders).toHaveBeenCalledWith(
      deps,
      undefined,
      expect.any(Set)
    );
  });

  test("leaves out hidden and unknown variants", async () => {
    const { soLimited, but, sach } = shop.variants;
    await t.db
      .update(productVariants)
      .set({ hidden: true })
      .where(eq(productVariants.id, but));
    await t.db
      .update(Product)
      .set({ hidden: true })
      .where(eq(Product.id, shop.products.sach));

    const response = await getStock(
      `?variants=${soLimited},${but},${sach},2147483647`
    );

    expect(await response.json()).toEqual({ stock: { [soLimited]: 3 } });
  });

  test("gives back expired holds before it reads", async () => {
    const order = await placed();
    later();

    const response = await getStock(`?variants=${shop.variants.but}`);

    expect(await response.json()).toEqual({
      stock: { [shop.variants.but]: 10 },
    });
    expect(await orderStatus(order.id)).toBe("expired");
  });

  test("still answers when the release fails, and logs it", async () => {
    vi.mocked(releaseExpiredOrders).mockRejectedValueOnce(
      new TypeError("secret detail")
    );

    const response = await getStock(`?variants=${shop.variants.but}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      stock: { [shop.variants.but]: 10 },
    });
    expect(errors).toHaveBeenCalledWith(expect.any(String), {
      type: "TypeError",
      code: undefined,
    });
  });

  test.each([
    "",
    "?variants=",
    "?variants=abc",
    "?variants=0",
    "?variants=-1",
    "?variants=1.5",
    "?variants=1e3",
    "?variants=1,",
    "?variants=1,abc",
    "?variants=2147483648",
    `?variants=${Array.from({ length: 51 }, (_, i) => i + 1)}`,
  ])("refuses %j without a release", async (query) => {
    const response = await getStock(query);

    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(releaseExpiredOrders).not.toHaveBeenCalled();
  });

  test("counts an id once toward the limit of 50", async () => {
    const fifty = Array.from({ length: 50 }, (_, i) => i + 1);

    const response = await getStock(`?variants=${fifty},${fifty}`);

    expect(response.status).toBe(200);
  });

  test("runs on Node, is never cached and may take 30 seconds", () => {
    expect(stockRoute).toMatchObject({
      runtime: "nodejs",
      dynamic: "force-dynamic",
      maxDuration: 30,
    });
    expect(webhook).toMatchObject({
      runtime: "nodejs",
      dynamic: "force-dynamic",
    });
  });
});

test("tồn kho trả lời sau 3 giây khi nhả đơn bị treo", async () => {
  let fail!: (error: Error) => void;
  vi.mocked(releaseExpiredOrders).mockReturnValueOnce(
    new Promise<number>((_, reject) => (fail = reject))
  );
  const started = Date.now();
  const res = await stockRoute.GET(
    new NextRequest(`http://shop.test/api/stock?variants=${shop.variants.but}`)
  );

  expect(await res.json()).toEqual({ stock: { [shop.variants.but]: 10 } });
  expect(Date.now() - started).toBeGreaterThanOrEqual(2900);
  // Vercel keeps the function alive until the release ends.
  expect(waitUntil).toHaveBeenLastCalledWith(expect.any(Promise));
  // A late failure is handled: Vitest fails the run on an unhandled rejection.
  fail(new Error("late"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(errors).toHaveBeenCalledWith(
    "Could not release expired orders",
    expect.anything()
  );
});

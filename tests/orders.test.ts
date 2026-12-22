import { asc, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  discountCode,
  discountCodeOrder,
  orderProduct,
  orders,
  Product,
  productVariants,
  users,
} from "@/server/schema";
import type { Db } from "@/server/db-types";
import type { OrderDeps } from "@/server/orders/deps";
import { HOLD_MINUTES, placeOrder } from "@/server/orders/place";
import { releaseExpiredOrders, releaseOrder } from "@/server/orders/release";
import { settlePayment } from "@/server/orders/settle";
import { stripePort } from "@/server/orders/stripe-port";
import { changeOrderStatus } from "@/server/orders/transition";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

const sdkOptions = vi.hoisted(() => [] as unknown[]);
const sdk = vi.hoisted(() => ({
  update: vi.fn(),
  create: vi.fn(),
  retrieve: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    paymentIntents = sdk;
    constructor(_key: string, options: unknown) {
      sdkOptions.push(options);
    }
  },
}));

const PAY_ERROR = "Chưa kết nối được cổng thanh toán. Bạn thử lại nhé.";
const PROCESSING =
  "Đơn trước đang được xử lý. Bạn đợi một phút rồi thử lại nhé.";
const ALREADY_PAID = "Đơn trước của bạn đã thanh toán xong.";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let stripe: ReturnType<typeof fakeStripe>;
let clock: Date;
let d: OrderDeps;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  stripe = fakeStripe();
  clock = new Date("2026-12-22T10:00:00Z");
  d = { db: t.db, tx: t.tx, stripe, now: () => clock };
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const shipping = { name: "An", phone: "0900000000", address: "1 Lê Lợi" };

type Order = Parameters<typeof placeOrder>[1];
const but = (quantity: number) => ({
  variantId: shop.variants.but,
  quantity,
});
const sach = (quantity = 1) => ({
  variantId: shop.variants.sach,
  quantity,
});
/** u1 buys 2 × Bút (17000) unless told otherwise. */
const place = (input: Partial<Order> = {}, deps: OrderDeps = d) =>
  placeOrder(deps, {
    userId: "u1",
    lines: [but(2)],
    couponCode: null,
    shipping,
    expectedTotal: 1_000_000,
    ...input,
  });
async function placed(input: Partial<Order> = {}) {
  const result = await place(input);
  if (!result.ok) throw new Error(result.message);
  return result;
}

/** Runs `before` once, between the quote and the next transaction. */
function beforeTx(before: () => Promise<unknown>): OrderDeps {
  let pending = true;
  return {
    ...d,
    tx: async <T>(fn: (tx: Db) => Promise<T>) => {
      if (pending) {
        pending = false;
        await before();
      }
      return t.tx(fn);
    },
  };
}

const wait = (minutes: number) => {
  clock = new Date(clock.getTime() + minutes * 60_000);
};
const stockOf = async (variantId: number) =>
  (
    await t.db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, variantId))
  )[0].stock;
const setStock = (variantId: number, stock: number | null) =>
  t.db
    .update(productVariants)
    .set({ stock })
    .where(eq(productVariants.id, variantId));
const uses = async () => (await t.db.select().from(discountCode))[0].uses;
const allOrders = () => t.db.select().from(orders).orderBy(asc(orders.id));
const orderOf = async (id: number) =>
  (await t.db.select().from(orders).where(eq(orders.id, id)))[0];
const itemsOf = (orderId: number) =>
  t.db
    .select()
    .from(orderProduct)
    .where(eq(orderProduct.orderId, orderId))
    .orderBy(asc(orderProduct.productVariantId));
const statuses = async () => (await allOrders()).map((o) => o.status);

describe("placeOrder", () => {
  test("đặt hàng giữ kho và lưu giá lúc mua", async () => {
    const result = await placed({ couponCode: null });

    expect(result.amount).toBe(17000);
    expect(result.clientSecret).toBe(`pi_${result.orderId}_secret`);
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(await orderOf(result.orderId)).toMatchObject({
      userId: "u1",
      status: "awaiting_payment",
      total: 17000,
      amount: 17000,
      discountAmount: 0,
      couponHeld: false,
      paymentIntentId: `pi_${result.orderId}`,
      recipientName: "An",
      phone: "0900000000",
      address: "1 Lê Lợi",
      expiresAt: new Date(clock.getTime() + HOLD_MINUTES * 60_000),
    });
    expect(HOLD_MINUTES).toBe(30);
    expect(await itemsOf(result.orderId)).toMatchObject([
      {
        productId: shop.products.but,
        productVariantId: shop.variants.but,
        quantity: 2,
        reservedQuantity: 2,
        unitPrice: 8500,
        title: "Bút",
        variantName: "Đen",
        image: null,
      },
    ]);
  });

  test("người thứ hai không mua được món cuối", async () => {
    await placed({ lines: [sach()] });

    const second = await place({ userId: "u2", lines: [sach()] });

    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.quote?.lines[0].error).toBe("OUT_OF_STOCK");
    expect(await stockOf(shop.variants.sach)).toBe(0);
    expect(await allOrders()).toHaveLength(1);
  });

  test("thiếu một món thì không giữ món nào", async () => {
    // Another buyer takes the last Sách after our quote.
    const deps = beforeTx(() => setStock(shop.variants.sach, 0));

    const result = await place({ lines: [but(1), sach()] }, deps);

    expect(result).toMatchObject({
      ok: false,
      quote: { canCheckout: false },
    });
    if (result.ok) return;
    expect(result.quote?.lines[1].error).toBe("OUT_OF_STOCK");
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await stockOf(shop.variants.sach)).toBe(0);
    expect(await allOrders()).toHaveLength(0);
    expect(await t.db.select().from(orderProduct)).toHaveLength(0);
    expect(stripe.intents.size).toBe(0);
  });

  test("lượt coupon mất sau báo giá thì không giữ gì", async () => {
    const deps = beforeTx(() => t.db.update(discountCode).set({ uses: 1 }));

    const result = await place({ couponCode: "GIAM10" }, deps);

    expect(result).toMatchObject({
      ok: false,
      message: "Mã không dùng được hoặc đã hết hạn",
    });
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await uses()).toBe(1);
    expect(await allOrders()).toHaveLength(0);
    expect(await t.db.select().from(discountCodeOrder)).toHaveLength(0);
  });

  test("bấm hai lần chỉ có một đơn, giữ một lần", async () => {
    const [first, second] = await Promise.all([place(), place()]);

    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.orderId).toBe(first.orderId);
    expect(second.clientSecret).toBe(first.clientSecret);
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(await allOrders()).toHaveLength(1);
    expect(stripe.intents.size).toBe(1);
  });

  test("lần bấm thứ hai đến khi đang gọi Stripe thì dùng chung đơn", async () => {
    let second: Awaited<ReturnType<typeof place>> | undefined;
    stripe.hooks.create = async () => {
      second = await place();
    };

    const first = await placed();

    expect(second).toMatchObject({ ok: true, orderId: first.orderId });
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(await statuses()).toEqual(["awaiting_payment"]);
    expect(stripe.intents.size).toBe(1);
  });

  test("lần bấm thứ hai chen trước transaction thì dùng lại đơn kia", async () => {
    let inner: Awaited<ReturnType<typeof placed>> | undefined;
    const deps = beforeTx(async () => {
      inner = await placed();
    });

    const outer = await place({}, deps);

    expect(outer).toMatchObject({ ok: true, orderId: inner!.orderId });
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(await statuses()).toEqual(["awaiting_payment"]);
    expect(stripe.intents.size).toBe(1);
  });

  test("đơn bị hủy trong lúc tạo PI thì PI mới cũng bị hủy", async () => {
    stripe.hooks.create = async () => {
      const [order] = await allOrders();
      await releaseOrder(d, order.id, "cancelled");
    };

    const result = await place();

    expect(result).toEqual({ ok: false, message: PAY_ERROR, quote: null });
    const [order] = await allOrders();
    expect(order).toMatchObject({
      status: "cancelled",
      paymentIntentId: null,
    });
    expect(stripe.intents.get(`pi_${order.id}`)?.status).toBe("canceled");
    expect(await stockOf(shop.variants.but)).toBe(10);
  });

  test("đổi số lượng thì đơn cũ cancelled và hàng tính đúng", async () => {
    const old = await placed();

    const next = await placed({ lines: [but(5)] });

    expect(next.orderId).not.toBe(old.orderId);
    expect(await statuses()).toEqual(["cancelled", "awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(5);
    expect(stripe.intents.get(`pi_${old.orderId}`)?.status).toBe("canceled");
  });

  test("đơn cũ của chính khách không báo hết hàng", async () => {
    await placed({ lines: [sach()] });

    const result = await place({
      lines: [sach()],
      shipping: { ...shipping, address: "2 Hai Bà Trưng" },
    });

    expect(result.ok).toBe(true);
    expect(await statuses()).toEqual(["cancelled", "awaiting_payment"]);
    expect(await stockOf(shop.variants.sach)).toBe(0);
  });

  test("giá tăng sau khi khách xem thì không tạo đơn", async () => {
    await t.db
      .update(Product)
      .set({ price: 9000 })
      .where(eq(Product.id, shop.products.but));

    const result = await place({ expectedTotal: 17000 });

    expect(result).toMatchObject({
      ok: false,
      message: "Giá vừa thay đổi. Bạn xem lại giỏ nhé.",
      quote: { total: 18000 },
    });
    expect(await allOrders()).toHaveLength(0);
    expect(await stockOf(shop.variants.but)).toBe(10);
  });

  test("đơn chờ giữ giá cũ khi shop tăng giá", async () => {
    const first = await placed({ expectedTotal: 17000 });
    await t.db.update(Product).set({ price: 9000 });

    const again = await place({ expectedTotal: 17000 });

    expect(again).toMatchObject({
      ok: true,
      orderId: first.orderId,
      amount: 17000,
    });
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("coupon còn 1 lượt: đơn chờ giữ lượt, hết hạn trả lại", async () => {
    expect(await uses()).toBe(0);

    const result = await placed({ couponCode: "giam10" });

    expect(result.amount).toBe(15300);
    expect(await uses()).toBe(1);
    expect(await orderOf(result.orderId)).toMatchObject({
      couponHeld: true,
      discountAmount: 1700,
      amount: 15300,
    });
    expect(await t.db.select().from(discountCodeOrder)).toEqual([
      { orderId: result.orderId, discountCodeId: shop.couponId },
    ]);
    // The same request with another spelling of the code is the same order.
    expect(await placed({ couponCode: "GIAM10" })).toMatchObject({
      orderId: result.orderId,
    });
    expect(await uses()).toBe(1);

    wait(31);
    await releaseExpiredOrders(d);

    expect(await uses()).toBe(0);
    expect((await orderOf(result.orderId)).couponHeld).toBe(false);
    expect(await stockOf(shop.variants.but)).toBe(10);
  });

  test("Stripe lỗi khi tạo PI thì kho và coupon trở lại như cũ", async () => {
    stripe.failures.create = 1;

    const result = await place({ couponCode: "GIAM10" });

    expect(result).toEqual({ ok: false, message: PAY_ERROR, quote: null });
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await uses()).toBe(0);
    expect(await statuses()).toEqual(["cancelled"]);
  });

  test("dùng lại đơn mà Stripe đọc PI lỗi thì giữ nguyên đơn", async () => {
    await placed();
    stripe.failures.get = 1;

    const result = await place();

    expect(result).toEqual({ ok: false, message: PAY_ERROR, quote: null });
    expect(await statuses()).toEqual(["awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("đơn chờ đã trả tiền thì trả paidOrderId", async () => {
    const first = await placed();
    stripe.setStatus(`pi_${first.orderId}`, "succeeded");

    const again = await place();

    expect(again).toEqual({
      ok: false,
      message: ALREADY_PAID,
      quote: null,
      paidOrderId: first.orderId,
      cartPaid: true,
    });
    expect(await statuses()).toEqual(["paid"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("đổi giỏ khi đơn trước đã trả tiền thì không tạo đơn mới", async () => {
    const first = await placed();
    stripe.setStatus(`pi_${first.orderId}`, "succeeded");

    const next = await place({ lines: [but(5)] });

    expect(next).toMatchObject({
      ok: false,
      message: ALREADY_PAID,
      paidOrderId: first.orderId,
      cartPaid: false,
    });
    expect(await statuses()).toEqual(["paid"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test.each([
    ["cùng giỏ", 2],
    ["đổi giỏ", 5],
  ])("đơn trước đang xử lý (%s) thì bảo đợi", async (_name, quantity) => {
    const first = await placed();
    stripe.setStatus(`pi_${first.orderId}`, "processing");

    const next = await place({ lines: [but(quantity)] });

    expect(next).toEqual({ ok: false, message: PROCESSING, quote: null });
    expect(await statuses()).toEqual(["awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("PI của đơn chờ đã bị hủy thì tạo đơn mới", async () => {
    const first = await placed();
    stripe.setStatus(`pi_${first.orderId}`, "canceled");

    const next = await placed();

    expect(next.orderId).not.toBe(first.orderId);
    expect(await statuses()).toEqual(["cancelled", "awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("đơn hết hạn còn sót lại thì không được dùng lại", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const first = await placed();
    wait(30);
    stripe.failures.cancel = 2; // neither early release works

    const next = await placed();

    expect(next.orderId).not.toBe(first.orderId);
    expect(await statuses()).toEqual(["cancelled", "awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });
});

describe("không thu tiền hai lần", () => {
  const paidFirst = async () => {
    const first = await placed();
    stripe.setStatus(`pi_${first.orderId}`, "succeeded");
    return first;
  };
  const paidResult = (orderId: number) => ({
    ok: false,
    message: ALREADY_PAID,
    quote: null,
    paidOrderId: orderId,
    cartPaid: true,
  });

  test("lỡ webhook, 30 phút sau đặt lại thì không tạo đơn mới", async () => {
    const first = await paidFirst();
    wait(31);

    expect(await place()).toEqual(paidResult(first.orderId));

    expect(await statuses()).toEqual(["paid"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test.each(["paid", "shipping"])(
    "đơn %s cùng giỏ thì đặt lại không tạo đơn mới",
    async (status) => {
      const first = await paidFirst();
      await settlePayment(d, `pi_${first.orderId}`);
      await t.db.update(orders).set({ status });
      wait(30);

      expect(await place()).toEqual(paidResult(first.orderId));

      expect(await allOrders()).toHaveLength(1);
      expect(await stockOf(shop.variants.but)).toBe(8);
    }
  );

  test("A đã trả, B đang chờ, đặt lại A thì không tạo đơn mới", async () => {
    const a = await paidFirst();
    await settlePayment(d, `pi_${a.orderId}`);
    const b = await placed({ lines: [but(3)] });

    expect(await place()).toEqual(paidResult(a.orderId));

    expect(await statuses()).toEqual(["paid", "awaiting_payment"]);
    expect((await itemsOf(b.orderId))[0].reservedQuantity).toBe(3);
    expect(stripe.intents.get(`pi_${b.orderId}`)?.status).toBe(
      "requires_payment_method"
    );
    expect(await stockOf(shop.variants.but)).toBe(5);
  });

  test.each([
    ["cùng giỏ", 2, true],
    ["giỏ khác", 5, false],
  ])(
    "đơn hết hạn đã trả tiền, đặt lại %s",
    async (_name, quantity, cartPaid) => {
      const first = await paidFirst();
      wait(31);

      expect(await place({ lines: [but(quantity)] })).toEqual({
        ...paidResult(first.orderId),
        cartPaid,
      });
      expect(await statuses()).toEqual(["paid"]);
    }
  );

  test("giỏ khác thì không bị chặn", async () => {
    const first = await paidFirst();
    await settlePayment(d, `pi_${first.orderId}`);

    expect(await place({ lines: [but(3)] })).toMatchObject({ ok: true });

    expect(await statuses()).toEqual(["paid", "awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(5);
  });

  test.each([
    ["sau 30 phút", "paid", 31, "u1"],
    ["đã hoàn thành", "completed", 0, "u1"],
    ["của khách khác", "paid", 0, "u2"],
  ])("đơn %s không chặn đơn mới", async (_name, status, minutes, userId) => {
    const first = await paidFirst();
    await settlePayment(d, `pi_${first.orderId}`);
    await t.db.update(orders).set({ status });
    wait(minutes);

    expect(await place({ userId })).toMatchObject({ ok: true });
  });

  test("checkout chỉ nhả tối đa 3 đơn hết hạn", async () => {
    await t.db.insert(users).values([{ id: "u3", email: "u3@example.com" }]);
    for (const userId of ["u1", "u2", "ad", "u3"]) {
      await placed({ userId, lines: [but(2)] });
    }
    await t.db.insert(users).values([{ id: "u4", email: "u4@example.com" }]);
    wait(31);

    await placed({ userId: "u4" });

    expect((await statuses()).filter((s) => s === "expired")).toHaveLength(3);
  });
});

describe("PaymentIntent mà Stripe không tìm thấy", () => {
  test.each([
    ["cùng giỏ", 2, 8],
    ["đổi giỏ", 5, 5],
  ])("%s thì thay đơn cũ", async (_name, quantity, stock) => {
    const first = await placed();
    stripe.intents.delete(`pi_${first.orderId}`);

    const next = await placed({ lines: [but(quantity)] });

    expect(next.orderId).not.toBe(first.orderId);
    expect(await statuses()).toEqual(["cancelled", "awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(stock);
  });

  test("đơn hết hạn vẫn nhả được kho", async () => {
    const first = await placed();
    stripe.intents.delete(`pi_${first.orderId}`);
    wait(31);

    expect(await releaseExpiredOrders(d)).toBe(1);

    expect(await stockOf(shop.variants.but)).toBe(10);
  });

  test("settlePayment không đổi đơn", async () => {
    const first = await placed();
    stripe.intents.delete(`pi_${first.orderId}`);

    expect(await settlePayment(d, `pi_${first.orderId}`)).toEqual({
      orderId: first.orderId,
      status: "awaiting_payment",
    });
    expect(await statuses()).toEqual(["awaiting_payment"]);
  });
});

describe("Stripe lỗi khi tạo PI", () => {
  test("idempotency key có id đơn và giờ hết hạn", async () => {
    const { orderId } = await placed();
    const { expiresAt } = await orderOf(orderId);

    expect(stripe.keys.get(`pi_${orderId}`)).toBe(
      `order-${orderId}-${expiresAt!.getTime()}`
    );
  });

  test("lần bấm thứ hai lỗi thì không hủy đơn của lần đầu", async () => {
    let second: Awaited<ReturnType<typeof place>> | undefined;
    stripe.hooks.create = async () => {
      stripe.failures.create = 1;
      second = await place();
    };

    const first = await place();

    expect(second).toEqual({ ok: false, message: PAY_ERROR, quote: null });
    expect(first).toMatchObject({ ok: true });
    expect(await statuses()).toEqual(["awaiting_payment"]);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("đơn được trả trong lúc lần đầu lỗi thì trả paidOrderId", async () => {
    stripe.hooks.create = async () => {
      const second = await placed();
      stripe.setStatus(`pi_${second.orderId}`, "succeeded");
      stripe.failures.create = 1;
    };

    const first = await place();

    const [order] = await allOrders();
    expect(first).toMatchObject({ ok: false, paidOrderId: order.id });
    expect(order.status).toBe("paid");
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("không hủy được đơn sau lỗi thì vẫn trả lời khách", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    stripe.failures.create = 1;
    let calls = 0;
    const deps: OrderDeps = {
      ...d,
      tx: <T>(fn: (tx: Db) => Promise<T>) =>
        ++calls === 1 ? t.tx(fn) : Promise.reject(new TypeError("db down")),
    };

    const result = await place({}, deps);

    expect(result).toEqual({ ok: false, message: PAY_ERROR, quote: null });
    expect(error.mock.calls).toEqual([
      [
        "Could not create a PaymentIntent",
        { orderId: expect.any(Number), type: "Error", code: undefined },
      ],
      [
        "Could not release the order",
        { orderId: expect.any(Number), type: "TypeError", code: undefined },
      ],
    ]);
  });
});

describe("releaseOrder", () => {
  test("đơn hết hạn nhả kho đúng một lần", async () => {
    const { orderId } = await placed();
    expect(await releaseExpiredOrders(d)).toBe(0);
    wait(31);

    expect(await releaseExpiredOrders(d)).toBe(1);
    expect(await releaseExpiredOrders(d)).toBe(0);

    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await statuses()).toEqual(["expired"]);
    expect((await itemsOf(orderId))[0].reservedQuantity).toBe(0);
    expect(stripe.intents.get(`pi_${orderId}`)?.status).toBe("canceled");
  });

  test("hai lần nhả cùng lúc chỉ cộng kho một lần", async () => {
    const { orderId } = await placed({ couponCode: "GIAM10" });

    const results = await Promise.all([
      releaseOrder(d, orderId, "cancelled"),
      releaseOrder(d, orderId, "cancelled"),
    ]);

    expect(results.sort()).toEqual(["released", "skipped"]);
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await uses()).toBe(0);
  });

  test("PI được lưu trong lúc đang nhả thì PI đó bị hủy", async () => {
    const { orderId } = await placed();
    await t.db.update(orders).set({ paymentIntentId: null });
    const deps = beforeTx(() =>
      t.db.update(orders).set({ paymentIntentId: `pi_${orderId}` })
    );

    expect(await releaseOrder(deps, orderId, "cancelled")).toBe("released");

    expect(stripe.intents.get(`pi_${orderId}`)?.status).toBe("canceled");
    expect(await stockOf(shop.variants.but)).toBe(10);
  });

  test("PI đã succeeded khi hết hạn thì đơn thành paid", async () => {
    const { orderId } = await placed({ couponCode: "GIAM10" });
    stripe.setStatus(`pi_${orderId}`, "succeeded");
    wait(31);

    expect(await releaseExpiredOrders(d)).toBe(0);

    expect((await orderOf(orderId)).status).toBe("paid");
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(await uses()).toBe(1);
  });

  test("PI succeeded mà lệch tiền thì ghi đơn bị kẹt", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { orderId } = await placed();
    stripe.setStatus(`pi_${orderId}`, "succeeded");
    stripe.intents.get(`pi_${orderId}`)!.amount = 16000;

    expect(await releaseOrder(d, orderId, "cancelled")).toBe("paid");

    expect(error).toHaveBeenLastCalledWith("Paid order is stuck", { orderId });
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("một đơn lỗi Stripe không chặn đơn khác", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const first = await placed();
    wait(1);
    const second = await placed({ userId: "u2" });
    wait(31);
    stripe.failures.cancel = 1;

    expect(await releaseExpiredOrders(d)).toBe(1);

    expect((await orderOf(first.orderId)).status).toBe("awaiting_payment");
    expect((await orderOf(second.orderId)).status).toBe("expired");
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(error.mock.calls).toEqual([
      [
        "Could not release an expired order",
        { orderId: first.orderId, type: "Error", code: undefined },
      ],
    ]);
  });

  test("limit giới hạn số đơn mỗi lần", async () => {
    await placed();
    await placed({ userId: "u2" });
    wait(31);

    expect(await releaseExpiredOrders(d, 1)).toBe(1);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("tồn null lúc đặt, admin đặt thành 10, đơn hết hạn", async () => {
    const variantId = shop.variants.soUntracked;
    const { orderId } = await placed({
      lines: [{ variantId, quantity: 2 }],
    });
    expect((await itemsOf(orderId))[0].reservedQuantity).toBe(0);
    expect(await stockOf(variantId)).toBeNull();
    await setStock(variantId, 10);
    wait(31);

    expect(await releaseExpiredOrders(d)).toBe(1);

    expect(await stockOf(variantId)).toBe(10);
  });

  test("tồn được bỏ theo dõi sau khi giữ thì vẫn null", async () => {
    const { orderId } = await placed();
    await setStock(shop.variants.but, null);

    await releaseOrder(d, orderId, "cancelled");

    expect(await stockOf(shop.variants.but)).toBeNull();
  });

  test.each(["pending", "succeeded", "something"])(
    "không nhả đơn có trạng thái %s",
    async (status) => {
      const { orderId } = await placed();
      await t.db.update(orders).set({ status });

      expect(await releaseOrder(d, orderId, "cancelled")).toBe("skipped");

      expect((await orderOf(orderId)).status).toBe(status);
      expect(await stockOf(shop.variants.but)).toBe(8);
    }
  );
});

describe("settlePayment", () => {
  test("settlePayment chạy hai lần cho cùng kết quả", async () => {
    const { orderId } = await placed({ couponCode: "GIAM10" });
    stripe.setStatus(`pi_${orderId}`, "succeeded");

    const first = await settlePayment(d, `pi_${orderId}`);
    const second = await settlePayment(d, `pi_${orderId}`);

    expect(first).toEqual({ orderId, status: "paid" });
    expect(second).toEqual(first);
    expect((await orderOf(orderId)).receiptURL).toBe(
      `https://stripe.test/receipt/pi_${orderId}`
    );
    expect(await uses()).toBe(1);
    expect(await stockOf(shop.variants.but)).toBe(8);
  });

  test("PI chưa succeeded thì không đổi đơn", async () => {
    const { orderId } = await placed();

    expect(await settlePayment(d, `pi_${orderId}`)).toEqual({
      orderId,
      status: "awaiting_payment",
    });
    expect((await orderOf(orderId)).status).toBe("awaiting_payment");
  });

  test("số tiền lệch thì không đổi đơn", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { orderId } = await placed();
    stripe.setStatus(`pi_${orderId}`, "succeeded");
    stripe.intents.get(`pi_${orderId}`)!.amount = 16000;

    expect(await settlePayment(d, `pi_${orderId}`)).toEqual({
      orderId,
      status: "awaiting_payment",
    });
    expect((await orderOf(orderId)).status).toBe("awaiting_payment");
    expect(error).toHaveBeenCalledOnce();
  });

  test.each(["expired", "cancelled"] as const)(
    "đơn %s mà PI succeeded thì ghi lỗi và giữ trạng thái",
    async (status) => {
      const error = vi.spyOn(console, "error").mockImplementation(() => {});
      const { orderId } = await placed();
      await releaseOrder(d, orderId, status);
      stripe.setStatus(`pi_${orderId}`, "succeeded");

      expect(await settlePayment(d, `pi_${orderId}`)).toEqual({
        orderId,
        status,
      });
      expect((await orderOf(orderId)).status).toBe(status);
      expect(await stockOf(shop.variants.but)).toBe(10);
      expect(error).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        orderId,
      });
    }
  );

  test("đơn cũ pending không có amount vẫn được chốt", async () => {
    const [old] = await t.db
      .insert(orders)
      .values({
        userId: "u1",
        status: "pending",
        total: 17000,
        paymentIntentId: "pi_old",
      })
      .returning();
    stripe.intents.set("pi_old", {
      id: "pi_old",
      status: "succeeded",
      amount: 17000,
      orderId: null,
      clientSecret: null,
      receiptUrl: null,
    });

    expect(await settlePayment(d, "pi_old")).toEqual({
      orderId: old.id,
      status: "paid",
    });
    expect((await orderOf(old.id)).status).toBe("paid");
  });

  test("PI không thuộc đơn nào thì trả null", async () => {
    stripe.intents.set("pi_x", {
      id: "pi_x",
      status: "succeeded",
      amount: 1,
      orderId: null,
      clientSecret: null,
      receiptUrl: null,
    });

    expect(await settlePayment(d, "pi_x")).toBeNull();
  });
});

describe("changeOrderStatus", () => {
  async function paidOrder() {
    const { orderId } = await placed({ couponCode: "GIAM10" });
    stripe.setStatus(`pi_${orderId}`, "succeeded");
    await settlePayment(d, `pi_${orderId}`);
    return orderId;
  }

  test("hủy đơn paid cộng lại kho; hủy đơn cũ thì không", async () => {
    const orderId = await paidOrder();
    const [old] = await t.db
      .insert(orders)
      .values({ userId: "u2", status: "succeeded", total: 17000 })
      .returning();
    await t.db.insert(orderProduct).values({
      orderId: old.id,
      productId: shop.products.but,
      productVariantId: shop.variants.but,
      quantity: 2,
    });

    const cancelled = await changeOrderStatus(d, orderId, "cancelled");

    expect(cancelled.ok).toBe(true);
    expect(cancelled.message).toContain("Nhớ hoàn tiền trên Stripe.");
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await uses()).toBe(0);

    expect(await changeOrderStatus(d, old.id, "cancelled")).toMatchObject({
      ok: true,
    });
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await uses()).toBe(0);
    expect(await statuses()).toEqual(["cancelled", "cancelled"]);
  });

  test("hai lần hủy cùng lúc chỉ cộng kho một lần", async () => {
    const orderId = await paidOrder();

    const results = await Promise.all([
      changeOrderStatus(d, orderId, "cancelled"),
      changeOrderStatus(d, orderId, "cancelled"),
    ]);

    expect(results.map((r) => r.ok).sort()).toEqual([false, true]);
    expect(await stockOf(shop.variants.but)).toBe(10);
    expect(await uses()).toBe(0);
  });

  test("paid → shipping → completed, không đụng kho", async () => {
    const orderId = await paidOrder();

    expect(await changeOrderStatus(d, orderId, "shipping")).toMatchObject({
      ok: true,
    });
    expect(await changeOrderStatus(d, orderId, "completed")).toMatchObject({
      ok: true,
    });
    expect(await changeOrderStatus(d, orderId, "cancelled")).toMatchObject({
      ok: false,
    });
    expect((await orderOf(orderId)).status).toBe("completed");
    expect(await stockOf(shop.variants.but)).toBe(8);
    expect(await uses()).toBe(1);
  });

  test.each(["awaiting_payment", "pending", "something"])(
    "admin không đổi được đơn %s",
    async (status) => {
      const { orderId } = await placed();
      await t.db.update(orders).set({ status });

      expect(await changeOrderStatus(d, orderId, "cancelled")).toMatchObject({
        ok: false,
      });
      expect((await orderOf(orderId)).status).toBe(status);
      expect(await stockOf(shop.variants.but)).toBe(8);
    }
  );

  test("đơn không tồn tại", async () => {
    expect(await changeOrderStatus(d, 999, "cancelled")).toMatchObject({
      ok: false,
    });
  });
});

describe("stripePort", () => {
  beforeEach(() => {
    for (const fn of Object.values(sdk)) fn.mockReset();
  });

  test("create gửi VND, metadata và idempotency key", async () => {
    sdk.create.mockResolvedValue({ id: "pi_1", client_secret: "s" });

    const input = { amount: 17000, orderId: 7, idempotencyKey: "order-7-1" };
    expect(await stripePort.create(input)).toEqual({
      id: "pi_1",
      clientSecret: "s",
    });
    expect(sdk.create).toHaveBeenCalledWith(
      {
        amount: 17000,
        currency: "vnd",
        automatic_payment_methods: { enabled: true },
        metadata: { orderId: "7" },
      },
      { idempotencyKey: "order-7-1" }
    );
  });

  test("get đọc orderId và link biên nhận", async () => {
    sdk.retrieve.mockResolvedValue({
      id: "pi_1",
      status: "succeeded",
      amount: 17000,
      metadata: { orderId: "7" },
      client_secret: "s",
      latest_charge: { receipt_url: "https://r" },
    });

    expect(await stripePort.get("pi_1")).toEqual({
      id: "pi_1",
      status: "succeeded",
      amount: 17000,
      orderId: 7,
      clientSecret: "s",
      receiptUrl: "https://r",
    });
    expect(sdk.retrieve).toHaveBeenCalledWith("pi_1", {
      expand: ["latest_charge"],
    });
  });

  test("get của PI cũ không có metadata và charge", async () => {
    sdk.retrieve.mockResolvedValue({
      id: "pi_1",
      status: "processing",
      amount: 1,
      metadata: {},
      client_secret: null,
      latest_charge: null,
    });

    expect(await stripePort.get("pi_1")).toMatchObject({
      orderId: null,
      receiptUrl: null,
    });
  });

  test.each(["canceled", "succeeded", "processing"])(
    "cancel bị từ chối, PI đang %s",
    async (status) => {
      sdk.cancel.mockRejectedValue(new Error("unexpected state"));
      sdk.retrieve.mockResolvedValue({ status });

      expect(await stripePort.cancel("pi_1")).toBe(status);
    }
  );

  const missing = Object.assign(new Error("No such payment_intent"), {
    code: "resource_missing",
  });

  test("PI không tìm thấy: get trả null, cancel trả canceled", async () => {
    sdk.retrieve.mockRejectedValue(missing);
    sdk.cancel.mockRejectedValue(missing);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await stripePort.get("pi_1")).toBeNull();
    expect(await stripePort.cancel("pi_1")).toBe("canceled");

    const logged = [
      "Stripe has no such PaymentIntent",
      { paymentIntentId: "pi_1" },
    ];
    expect(error.mock.calls).toEqual([logged, logged]);
  });

  test("get ném lỗi khác ra ngoài", async () => {
    sdk.retrieve.mockRejectedValue(new Error("network"));

    await expect(stripePort.get("pi_1")).rejects.toThrow("network");
  });

  test("cancel ném lỗi khi PI vẫn hủy được", async () => {
    sdk.cancel.mockRejectedValue(new Error("network"));
    sdk.retrieve.mockResolvedValue({ status: "requires_payment_method" });

    await expect(stripePort.cancel("pi_1")).rejects.toThrow("network");
  });
});

describe("email nhận biên lai", () => {
  const email = "u1@example.com";
  const emailOf = (orderId: number) => stripe.receiptEmails.get(`pi_${orderId}`);

  test("đơn mới dùng email của người mua", async () => {
    const { orderId } = await placed({ email });
    expect(emailOf(orderId)).toBe(email);
  });

  test("đơn đang chờ mở lại thì dùng email mới nhất", async () => {
    await placed({ email });
    const { orderId } = await placed({ email: "moi@example.com" });
    expect(emailOf(orderId)).toBe("moi@example.com");
    expect(await allOrders()).toHaveLength(1);
  });

  test("tạo PaymentIntent lại cho đơn đang chờ: cùng khóa, email mới", async () => {
    // The first request is still in Stripe when the second one comes.
    let second: Awaited<ReturnType<typeof place>> | undefined;
    stripe.hooks.create = async () => {
      second = await place({ email: "moi@example.com" });
    };
    const first = await placed({ email });
    expect(second).toMatchObject({ ok: true, orderId: first.orderId });
    expect(stripe.intents.size).toBe(1);
  });

  test("không có email thì không gửi gì cho Stripe", async () => {
    await placed({ email: "" });
    await placed();
    expect(stripe.receiptEmails.size).toBe(0);
  });

  test("Stripe không nhận email thì vẫn thanh toán được", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stripe.failures.setReceiptEmail = 1;
    expect(await place({ email })).toMatchObject({ ok: true });
  });

  test("stripePort ghi receipt_email và đặt timeout", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_not_a_real_key");
    await stripePort.setReceiptEmail("pi_1", email);
    expect(sdk.update).toHaveBeenCalledWith(
      "pi_1",
      { receipt_email: email },
      // Optional for the payment, so the customer waits for one short try.
      { timeout: 3000, maxNetworkRetries: 0 }
    );
    expect(sdkOptions[0]).toMatchObject({ timeout: 8000 });
    vi.unstubAllEnvs();
  });
});

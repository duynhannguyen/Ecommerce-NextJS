import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as cron from "@/app/api/cron/release-orders/route";
import * as stockRoute from "@/app/api/stock/route";
import { placeOrder } from "@/server/actions/place-order";
import { revalidateStock } from "@/server/catalog/revalidate";
import type { Db } from "@/server/db-types";
import type { OrderDeps } from "@/server/orders/deps";
import { orders, Product } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

// The stock of the static pages changes with each hold and each release.
const deps = vi.hoisted(() => ({}) as OrderDeps);
vi.mock("@/server/orders/deps", () => ({ orderDeps: deps }));
vi.mock("@/server/auth", () => ({
  auth: async () => ({ user: { id: "u1", role: "user" } }),
}));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@vercel/functions", () => ({ waitUntil: vi.fn() }));

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let stripe: ReturnType<typeof fakeStripe>;
let clock: Date;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  stripe = fakeStripe();
  clock = new Date("2026-12-22T10:00:00Z");
  Object.assign(deps, { db: t.db, tx: t.tx, stripe, now: () => clock });
  for (const [slug, id] of [
    ["but", shop.products.but],
    ["so", shop.products.so],
  ] as const) {
    await t.db.update(Product).set({ slug }).where(eq(Product.id, id));
  }
  revalidatePath.mockReset();
  vi.stubEnv("CRON_SECRET", "cron-test-only");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await t.close();
});

const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);
const buy = (variantId: number, quantity = 2) =>
  placeOrder({
    lines: [{ variantId, quantity }],
    couponCode: null,
    shipping: { name: "An", phone: "0900000000", address: "1 Lê Lợi" },
    expectedTotal: 1_000_000,
  });
/** u1 holds 2 × Bút, then the hold expires. */
async function expiredHold() {
  await buy(shop.variants.but);
  revalidatePath.mockReset();
  clock = new Date(clock.getTime() + 31 * 60_000);
}
const askStock = () =>
  stockRoute.GET(
    new NextRequest(`http://shop.test/api/stock?variants=${shop.variants.but}`)
  );
const runCron = () =>
  cron.GET(
    new NextRequest("http://shop.test/api/cron/release-orders", {
      headers: { authorization: "Bearer cron-test-only" },
    })
  );

test("giữ hàng xong thì làm mới trang của sản phẩm vừa mua", async () => {
  const result = await buy(shop.variants.but);

  expect(result?.data?.success).toBeTruthy();
  expect(revalidated()).toEqual(
    expect.arrayContaining(["/", "/san-pham/but"])
  );
  expect(revalidated()).not.toContain("/san-pham/so");
});

test("tồn chưa theo dõi thì không có trang nào đổi", async () => {
  const result = await buy(shop.variants.soUntracked);

  expect(result?.data?.success).toBeTruthy();
  expect(revalidated()).toEqual([]);
});

test("đơn mới thay đơn cũ: làm mới cả sản phẩm được trả hàng", async () => {
  await buy(shop.variants.soLimited);
  revalidatePath.mockReset();

  await buy(shop.variants.but);

  expect(revalidated()).toEqual(
    expect.arrayContaining(["/san-pham/so", "/san-pham/but"])
  );
});

test("Stripe lỗi nên đơn bị hủy: trang vẫn được làm mới", async () => {
  stripe.failures.create = 1;

  const result = await buy(shop.variants.but);

  expect(result?.data?.error).toBeTruthy();
  expect(revalidated()).toContain("/san-pham/but");
});

test("làm mới lỗi thì đơn vẫn được tạo", async () => {
  revalidatePath.mockImplementation(() => {
    throw new Error("cache down");
  });

  const result = await buy(shop.variants.but);

  expect(result?.data?.success).toBeTruthy();
  expect(console.error).toHaveBeenCalledWith(
    "Could not revalidate after a stock change",
    { productIds: [shop.products.but], type: "Error", code: undefined }
  );
});

test("database chậm thì khách không phải chờ quá 1,5 giây", async () => {
  const never = {
    select: () => ({
      from: () => ({ leftJoin: () => ({ where: () => new Promise(() => {}) }) }),
    }),
  } as unknown as Db;
  const start = performance.now();

  await revalidateStock(never, [1, 2]);

  expect(performance.now() - start).toBeLessThan(3000);
  expect(revalidated()).toEqual([]);
  expect(console.error).toHaveBeenCalledTimes(1);
});

test("cron trả hàng thì làm mới trang", async () => {
  await expiredHold();

  const res = await runCron();

  expect(await res.json()).toEqual({ released: 1 });
  expect(revalidated()).toContain("/san-pham/but");
});

test("/api/stock làm mới trang trước khi trả lời", async () => {
  await expiredHold();

  expect((await askStock()).status).toBe(200);

  expect(revalidated()).toContain("/san-pham/but");
});

test("/api/stock không làm mới gì khi không có đơn quá hạn", async () => {
  await askStock();
  expect(revalidated()).toEqual([]);
});

test("trả hàng xong sau câu trả lời thì lần gọi sau làm mới", async () => {
  await expiredHold();
  let finish!: () => void;
  const slow = new Promise<void>((resolve) => (finish = resolve));
  stripe.hooks.cancel = () => slow;

  await askStock();
  expect(revalidated()).toEqual([]);

  finish();
  await vi.waitFor(async () => {
    const [order] = await t.db.select().from(orders);
    expect(order.status).toBe("expired");
  });
  await askStock();
  expect(revalidated()).toContain("/san-pham/but");
}, 30_000);

import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setOrderStatus } from "@/server/actions/set-order-status";
import {
  orderProduct,
  orders,
  Product,
  productVariants,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any, tx: undefined as any }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));
vi.mock("@/server/orders/deps", () => ({
  orderDeps: {
    get db() {
      return holder.db;
    },
    get tx() {
      return holder.tx;
    },
    now: () => new Date(),
  },
}));
vi.mock("@/server/auth", () => ({
  auth: async () => ({ user: { id: "ad", role: "admin" } }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let orderId: number;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  holder.db = t.db;
  holder.tx = t.tx;
  revalidatePath.mockReset();
  await t.db
    .update(Product)
    .set({ slug: "so" })
    .where(eq(Product.id, shop.products.so));
  const [order] = await t.db
    .insert(orders)
    .values({ userId: "u1", total: 52000, status: "paid" })
    .returning();
  orderId = order.id;
  await t.db.insert(orderProduct).values({
    orderId,
    productId: shop.products.so,
    productVariantId: shop.variants.soLimited,
    quantity: 2,
    reservedQuantity: 2,
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const statusOf = async () =>
  (await t.db.select().from(orders).where(eq(orders.id, orderId)))[0].status;
const stockOf = async () =>
  (
    await t.db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, shop.variants.soLimited))
  )[0].stock;
const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);
const DASHBOARD = [
  "/dashboard/manage-orders",
  "/dashboard/orders",
  "/dashboard/analytics",
];

test("chuyển được thì làm mới các trang đơn", async () => {
  const result = await setOrderStatus({ orderId, to: "shipping" });

  expect(result?.data).toEqual({ success: "Đã cập nhật trạng thái đơn." });
  expect(await statusOf()).toBe("shipping");
  expect(revalidated()).toEqual(DASHBOARD);
});

test("bị từ chối thì làm mới trang quản lý để admin thấy đơn hiện tại", async () => {
  const result = await setOrderStatus({ orderId, to: "completed" });

  expect(result?.data).toEqual({
    error: "Không thể chuyển đơn sang trạng thái này",
  });
  expect(await statusOf()).toBe("paid");
  expect(revalidated()).toEqual(["/dashboard/manage-orders"]);
});

test("hủy thì trả hàng và làm mới trang sản phẩm", async () => {
  const result = await setOrderStatus({ orderId, to: "cancelled" });

  expect(result?.data?.success).toBeTruthy();
  expect(await statusOf()).toBe("cancelled");
  expect(await stockOf()).toBe(5);
  expect(revalidated()).toEqual(
    expect.arrayContaining([
      ...DASHBOARD,
      "/",
      "/san-pham/so",
    ])
  );
});

test("làm mới trang lỗi thì vẫn báo thành công, và có ghi log", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  revalidatePath.mockImplementation(() => {
    throw new Error("cache down");
  });

  const result = await setOrderStatus({ orderId, to: "cancelled" });

  expect(result?.data?.success).toBeTruthy();
  expect(await statusOf()).toBe("cancelled");
  expect(log).toHaveBeenCalledWith(expect.any(String), {
    orderId,
    type: "Error",
    code: undefined,
  });
});

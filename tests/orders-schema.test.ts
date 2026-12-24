import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test } from "vitest";
import { Product, orderProduct, orders, productVariants } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
});
afterEach(() => t.close());

const order = (userId: string, status: string) =>
  t.db.insert(orders).values({ userId, status, total: 26000 }).returning();

test("tồn kho không được âm", async () => {
  await expect(
    t.db
      .update(productVariants)
      .set({ stock: -1 })
      .where(eq(productVariants.id, shop.variants.soLimited))
  ).rejects.toThrow("stock_not_negative");
});

test("mỗi khách chỉ có một đơn đang chờ", async () => {
  await order("u1", "awaiting_payment");
  await expect(order("u1", "awaiting_payment")).rejects.toThrow(
    "orders_one_waiting"
  );
  await order("u1", "paid");
  await order("u1", "paid");
  await order("u2", "awaiting_payment");
});

test("không xóa được phân loại hay sản phẩm đã có đơn", async () => {
  const [placed] = await order("u1", "paid");
  await t.db.insert(orderProduct).values({
    orderId: placed.id,
    productId: shop.products.so,
    productVariantId: shop.variants.soLimited,
    quantity: 1,
  });

  await expect(
    t.db
      .delete(productVariants)
      .where(eq(productVariants.id, shop.variants.soLimited))
  ).rejects.toThrow("orderProduct_productVariantId_productVariants_id_fk");
  await expect(
    t.db.delete(Product).where(eq(Product.id, shop.products.so))
  ).rejects.toThrow(/foreign key/);
  expect(await t.db.select().from(orderProduct)).toHaveLength(1);

  // Items nobody ordered can still be deleted.
  await t.db.delete(Product).where(eq(Product.id, shop.products.sach));
});

test("khóa ngoại productId tự chặn việc xóa sản phẩm", async () => {
  const [placed] = await order("u1", "paid");
  // The variant belongs to another product, so only productId points at Sách.
  await t.db.insert(orderProduct).values({
    orderId: placed.id,
    productId: shop.products.sach,
    productVariantId: shop.variants.but,
    quantity: 1,
  });

  await expect(
    t.db.delete(Product).where(eq(Product.id, shop.products.sach))
  ).rejects.toThrow("orderProduct_productId_product_id_fk");
});

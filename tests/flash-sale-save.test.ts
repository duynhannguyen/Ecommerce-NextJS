import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { FlashSaleInput } from "@/lib/flash-sale";
import type { Db, RunTx } from "@/server/db-types";
import {
  deleteFlashSale,
  saveFlashSale,
  setFlashSaleActive,
} from "@/server/flash-sale/save";
import {
  Product,
  flashSale,
  flashSaleItem,
  orderProduct,
  orders,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

let db: Db;
let tx: RunTx;
let close: () => Promise<void>;
let shop: Awaited<ReturnType<typeof seedShop>>;

const NOW = new Date("2026-12-24T12:00:00Z");
const h = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);
const deps = () => ({ db, tx, now: () => NOW });

beforeEach(async () => {
  ({ db, tx, close } = await createTestDb());
  shop = await seedShop(db);
});
afterEach(() => close());

const input = (extra: Partial<FlashSaleInput> = {}): FlashSaleInput => ({
  name: "Giáng sinh",
  startsAt: h(1),
  endsAt: h(5),
  items: [{ productId: shop.products.so, salePrice: 12000, slots: 5 }],
  ...extra,
});

const save = (extra: Partial<FlashSaleInput> = {}) =>
  saveFlashSale(deps(), input(extra));

async function saved(extra: Partial<FlashSaleInput> = {}) {
  const result = await save(extra);
  if (!result.ok) throw new Error(result.message);
  return result.id;
}

describe("saveFlashSale", () => {
  test("lưu đợt và các sản phẩm", async () => {
    const id = await saved();
    const items = await db
      .select()
      .from(flashSaleItem)
      .where(eq(flashSaleItem.saleId, id));
    expect(items).toMatchObject([{ salePrice: 12000, slots: 5, taken: 0 }]);
  });

  test("giá sale bằng hoặc cao hơn giá gốc thì từ chối", async () => {
    for (const salePrice of [26000, 30000]) {
      const result = await save({
        items: [{ productId: shop.products.so, salePrice, slots: 1 }],
      });
      expect(result.ok).toBe(false);
    }
    expect(await db.select().from(flashSale)).toHaveLength(0);
  });

  test("giờ kết thúc đã qua thì từ chối", async () => {
    const result = await save({ startsAt: h(-5), endsAt: h(-1) });
    expect(result.ok).toBe(false);
  });

  test("trùng sản phẩm và giờ thì từ chối, nêu tên đợt và sản phẩm", async () => {
    await saved();
    const result = await save({ name: "Đợt khác", startsAt: h(2), endsAt: h(3) });
    expect(result).toMatchObject({ ok: false });
    const message = (result as { message: string }).message;
    expect(message).toContain("Sổ");
    expect(message).toContain('"Giáng sinh"');
    expect(await db.select().from(flashSale)).toHaveLength(1);
  });

  test("sản phẩm khác thì cùng giờ được", async () => {
    await saved();
    const result = await save({
      name: "Bút",
      items: [{ productId: shop.products.but, salePrice: 5000, slots: null }],
    });
    expect(result.ok).toBe(true);
  });

  test("đợt nối tiếp nhau đúng một thời điểm thì được", async () => {
    await saved({ startsAt: h(1), endsAt: h(5) });
    const result = await save({ name: "Sau", startsAt: h(5), endsAt: h(8) });
    expect(result.ok).toBe(true);
  });

  test("hai admin lưu cùng lúc: chỉ một đợt được lưu", async () => {
    const results = await Promise.all([
      save({ name: "A" }),
      save({ name: "B" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await db.select().from(flashSale)).toHaveLength(1);
  });

  test("đợt đã tắt không tính là trùng; bật lại thì kiểm tra lại", async () => {
    const first = await saved();
    await setFlashSaleActive(deps(), first, false);
    const second = await saved({ name: "Đợt hai" });

    const again = await setFlashSaleActive(deps(), first, true);
    expect(again.ok).toBe(false);
    expect(await setFlashSaleActive(deps(), second, false)).toMatchObject({
      ok: true,
    });
    expect(await setFlashSaleActive(deps(), first, true)).toMatchObject({
      ok: true,
    });
  });

  describe("đợt đang chạy", () => {
    let id: number;
    beforeEach(async () => {
      id = await saved({ startsAt: h(-1), endsAt: h(3) });
    });

    test("đổi salePrice, startsAt hoặc bỏ sản phẩm thì từ chối", async () => {
      const base = { id, startsAt: h(-1), endsAt: h(3) };
      const price = await save({
        ...base,
        items: [{ productId: shop.products.so, salePrice: 11000, slots: 5 }],
      });
      const start = await save({ ...base, startsAt: h(-2) });
      const drop = await save({
        ...base,
        items: [{ productId: shop.products.but, salePrice: 5000, slots: 5 }],
      });
      expect([price.ok, start.ok, drop.ok]).toEqual([false, false, false]);
    });

    test("tăng slots hoặc đổi endsAt thì được", async () => {
      const result = await save({
        id,
        startsAt: h(-1),
        endsAt: h(6),
        items: [{ productId: shop.products.so, salePrice: 12000, slots: 9 }],
      });
      expect(result.ok).toBe(true);
      const [item] = await db.select().from(flashSaleItem);
      expect(item.slots).toBe(9);
    });

    test("slots thấp hơn taken thì từ chối", async () => {
      await db.update(flashSaleItem).set({ taken: 3 });
      const result = await save({
        id,
        startsAt: h(-1),
        endsAt: h(3),
        items: [{ productId: shop.products.so, salePrice: 12000, slots: 2 }],
      });
      expect(result.ok).toBe(false);
    });
  });

  test("đợt sắp chạy: đổi giá và thêm sản phẩm thì được", async () => {
    const id = await saved();
    const result = await save({
      id,
      items: [
        { productId: shop.products.so, salePrice: 10000, slots: 5 },
        { productId: shop.products.but, salePrice: 5000, slots: null },
      ],
    });
    expect(result.ok).toBe(true);
    expect(await db.select().from(flashSaleItem)).toHaveLength(2);
  });
});

describe("deleteFlashSale", () => {
  test("xóa được đợt chưa có đơn", async () => {
    const id = await saved();
    expect((await deleteFlashSale(deps(), id)).ok).toBe(true);
    expect(await db.select().from(flashSaleItem)).toHaveLength(0);
  });

  test("đợt đã có đơn thì không xóa được, chỉ tắt được", async () => {
    const id = await saved();
    const [item] = await db.select().from(flashSaleItem);
    const [order] = await db
      .insert(orders)
      .values({ userId: "u1", total: 12000, status: "paid" })
      .returning();
    const [variant] = await db.query.productVariants.findMany({
      where: (v, { eq }) => eq(v.productId, shop.products.so),
    });
    await db.insert(orderProduct).values({
      orderId: order.id,
      productId: shop.products.so,
      productVariantId: variant.id,
      quantity: 1,
      flashSaleItemId: item.id,
    });

    expect((await deleteFlashSale(deps(), id)).ok).toBe(false);
    expect((await setFlashSaleActive(deps(), id, false)).ok).toBe(true);
    expect(await db.select().from(flashSale)).toHaveLength(1);
  });
});

test("xóa sản phẩm còn trong đợt sale bị chặn", async () => {
  await saved();
  await expect(
    db.delete(Product).where(eq(Product.id, shop.products.so))
  ).rejects.toThrow();
});

describe("salePriceWarning", () => {
  test("giá gốc mới không cao hơn giá sale thì cảnh báo", async () => {
    await saved();
    const { salePriceWarning } = await import("@/server/flash-sale/warn");
    expect(await salePriceWarning(db, shop.products.so, 12000, NOW)).toContain(
      "12.000"
    );
    expect(await salePriceWarning(db, shop.products.so, 12001, NOW)).toBeNull();
    expect(await salePriceWarning(db, shop.products.but, 5000, NOW)).toBeNull();
  });

  test("đợt đã tắt hoặc đã qua thì không cảnh báo", async () => {
    const id = await saved();
    const { salePriceWarning } = await import("@/server/flash-sale/warn");
    await setFlashSaleActive(deps(), id, false);
    expect(await salePriceWarning(db, shop.products.so, 1000, NOW)).toBeNull();
  });
});

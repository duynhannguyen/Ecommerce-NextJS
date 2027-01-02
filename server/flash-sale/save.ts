import "server-only";
import { and, asc, eq, gt, inArray, lt, ne, sql } from "drizzle-orm";
import { saleStatus, type FlashSaleInput } from "@/lib/flash-sale";
import { formatPrice } from "@/lib/format-price";
import { formatVn } from "@/lib/vn-time";
import type { Db, RunTx } from "../db-types";
import { Product, flashSale, flashSaleItem, orderProduct } from "../schema";

/** Same key for every writer, so two admins cannot save at the same time. */
const SALE_LOCK = 4207;

type Deps = { db: Db; tx: RunTx; now: () => Date };
export type SaveResult =
  | { ok: true; id: number }
  /** `productId`: the product that the message is about, if it is about one. */
  | { ok: false; message: string; productId?: number };

type Problem = { message: string; productId?: number };
const fail = (message: string, productId?: number): SaveResult => ({
  ok: false,
  message,
  productId,
});
const failWith = (problem: Problem): SaveResult =>
  fail(problem.message, problem.productId);

/** The first active sale that shares a product and time with this one. */
async function findOverlap(
  tx: Db,
  sale: {
    id?: number;
    startsAt: Date;
    endsAt: Date;
    productIds: number[];
  }
): Promise<Problem | null> {
  if (sale.productIds.length === 0) return null;
  const [clash] = await tx
    .select({
      name: flashSale.name,
      startsAt: flashSale.startsAt,
      endsAt: flashSale.endsAt,
      title: Product.title,
      productId: Product.id,
    })
    .from(flashSaleItem)
    .innerJoin(flashSale, eq(flashSale.id, flashSaleItem.saleId))
    .innerJoin(Product, eq(Product.id, flashSaleItem.productId))
    .where(
      and(
        inArray(flashSaleItem.productId, sale.productIds),
        eq(flashSale.active, true),
        sale.id === undefined ? undefined : ne(flashSale.id, sale.id),
        // Sales that meet at one moment do not overlap.
        lt(flashSale.startsAt, sale.endsAt),
        gt(flashSale.endsAt, sale.startsAt)
      )
    )
    .orderBy(asc(flashSale.startsAt), asc(flashSale.id))
    .limit(1);
  if (!clash) return null;
  return {
    productId: clash.productId,
    message: `${clash.title} đã có trong đợt "${clash.name}" (${formatVn(clash.startsAt)} đến ${formatVn(clash.endsAt)}).`,
  };
}

const lock = (tx: Db) => tx.execute(sql`select pg_advisory_xact_lock(${SALE_LOCK})`);

async function checkPrices(
  tx: Db,
  items: FlashSaleInput["items"]
): Promise<Problem | null> {
  const products = await tx
    .select({ id: Product.id, title: Product.title, price: Product.price })
    .from(Product)
    .where(
      inArray(
        Product.id,
        items.map((item) => item.productId)
      )
    );
  const byId = new Map(products.map((product) => [product.id, product]));
  for (const item of items) {
    const product = byId.get(item.productId);
    if (!product) {
      return {
        message: "Có sản phẩm không còn trong shop. Bạn tải lại trang nhé.",
        productId: item.productId,
      };
    }
    const listPrice = Math.round(product.price);
    if (item.salePrice >= listPrice) {
      return {
        message: `Giá sale của ${product.title} phải thấp hơn giá gốc (${formatPrice(listPrice)}).`,
        productId: item.productId,
      };
    }
  }
  return null;
}

/**
 * Creates a sale, or changes the one with `input.id`. The overlap check runs
 * after the lock, so two saves of the same product and time cannot both pass.
 */
export async function saveFlashSale(
  d: Deps,
  input: FlashSaleInput
): Promise<SaveResult> {
  const now = d.now();
  if (input.endsAt <= now) return fail("Giờ kết thúc phải ở tương lai.");

  return d.tx(async (tx) => {
    await lock(tx);

    const priceError = await checkPrices(tx, input.items);
    if (priceError) return failWith(priceError);

    const productIds = input.items.map((item) => item.productId);
    const values = {
      name: input.name,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
    };

    if (input.id === undefined) {
      const clash = await findOverlap(tx, { ...values, productIds });
      if (clash) return failWith(clash);
      const [created] = await tx
        .insert(flashSale)
        .values(values)
        .returning({ id: flashSale.id });
      await tx
        .insert(flashSaleItem)
        .values(input.items.map((item) => ({ ...item, saleId: created.id })));
      return { ok: true, id: created.id };
    }

    const [existing] = await tx
      .select()
      .from(flashSale)
      .where(eq(flashSale.id, input.id));
    if (!existing) return fail("Không tìm thấy đợt này.");
    if (existing.endsAt <= now) return fail("Đợt này đã kết thúc.");

    const old = await tx
      .select()
      .from(flashSaleItem)
      .where(eq(flashSaleItem.saleId, existing.id));
    const oldByProduct = new Map(old.map((item) => [item.productId, item]));

    if (saleStatus(existing, now) === "running") {
      if (input.startsAt.getTime() !== existing.startsAt.getTime()) {
        return fail("Đợt đang chạy: không đổi được giờ bắt đầu.");
      }
      for (const item of old) {
        if (!productIds.includes(item.productId)) {
          return fail("Đợt đang chạy: không bỏ được sản phẩm.", item.productId);
        }
      }
      for (const item of input.items) {
        const before = oldByProduct.get(item.productId);
        if (before && before.salePrice !== item.salePrice) {
          return fail(
            "Đợt đang chạy: không đổi được giá sale.",
            item.productId
          );
        }
      }
    }

    for (const item of input.items) {
      const before = oldByProduct.get(item.productId);
      if (before && item.slots !== null && item.slots < before.taken) {
        return fail(
          `Số suất không được thấp hơn số đã giữ (${before.taken}).`,
          item.productId
        );
      }
    }

    if (existing.active) {
      const clash = await findOverlap(tx, {
        ...values,
        id: existing.id,
        productIds,
      });
      if (clash) return failWith(clash);
    }

    await tx.update(flashSale).set(values).where(eq(flashSale.id, existing.id));

    const removed = old
      .filter((item) => !productIds.includes(item.productId))
      .map((item) => item.id);
    if (removed.length > 0) {
      await tx.delete(flashSaleItem).where(inArray(flashSaleItem.id, removed));
    }
    for (const item of input.items) {
      const before = oldByProduct.get(item.productId);
      if (before) {
        await tx
          .update(flashSaleItem)
          .set({ salePrice: item.salePrice, slots: item.slots })
          .where(eq(flashSaleItem.id, before.id));
      } else {
        await tx.insert(flashSaleItem).values({ ...item, saleId: existing.id });
      }
    }
    return { ok: true, id: existing.id };
  });
}

/** Turns a sale on or off. Turning it on checks the overlap again. */
export async function setFlashSaleActive(
  d: Deps,
  id: number,
  active: boolean
): Promise<SaveResult> {
  return d.tx(async (tx) => {
    await lock(tx);
    const [sale] = await tx.select().from(flashSale).where(eq(flashSale.id, id));
    if (!sale) return fail("Không tìm thấy đợt này.");

    if (active && !sale.active) {
      const items = await tx
        .select({ productId: flashSaleItem.productId })
        .from(flashSaleItem)
        .where(eq(flashSaleItem.saleId, id));
      const clash = await findOverlap(tx, {
        id,
        startsAt: sale.startsAt,
        endsAt: sale.endsAt,
        productIds: items.map((item) => item.productId),
      });
      if (clash) return failWith(clash);
    }
    await tx.update(flashSale).set({ active }).where(eq(flashSale.id, id));
    return { ok: true, id };
  });
}

/** Deletes a sale that no order used. A sale with orders can only be turned off. */
export async function deleteFlashSale(
  d: Deps,
  id: number
): Promise<SaveResult> {
  return d.tx(async (tx) => {
    await lock(tx);
    const [sale] = await tx.select().from(flashSale).where(eq(flashSale.id, id));
    if (!sale) return fail("Không tìm thấy đợt này.");

    const [used] = await tx
      .select({ id: orderProduct.id })
      .from(orderProduct)
      .innerJoin(
        flashSaleItem,
        eq(flashSaleItem.id, orderProduct.flashSaleItemId)
      )
      .where(eq(flashSaleItem.saleId, id))
      .limit(1);
    if (used) return fail("Đợt này đã có đơn hàng. Bạn chỉ tắt được, không xóa được.");

    await tx.delete(flashSale).where(eq(flashSale.id, id));
    return { ok: true, id };
  });
}

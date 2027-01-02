import "server-only";
import { and, eq, gt, inArray } from "drizzle-orm";
import type { SaleOffer } from "@/lib/flash-sale";
import type { Db } from "../db-types";
import { flashSale, flashSaleItem } from "../schema";

/**
 * The offers of these products that are on, or not over yet. The caller picks
 * the one that sets the price (activeOffer). `ownSlots` are slots that the
 * customer's unpaid order holds: they count as free, like held stock.
 */
export async function loadOffers(
  db: Db,
  productIds: number[],
  now: Date,
  ownSlots: Map<number, number> = new Map()
): Promise<Map<number, SaleOffer[]>> {
  const offers = new Map<number, SaleOffer[]>();
  if (productIds.length === 0) return offers;

  const rows = await db
    .select({
      itemId: flashSaleItem.id,
      saleId: flashSale.id,
      productId: flashSaleItem.productId,
      salePrice: flashSaleItem.salePrice,
      slots: flashSaleItem.slots,
      taken: flashSaleItem.taken,
      startsAt: flashSale.startsAt,
      endsAt: flashSale.endsAt,
    })
    .from(flashSaleItem)
    .innerJoin(flashSale, eq(flashSale.id, flashSaleItem.saleId))
    .where(
      and(
        inArray(flashSaleItem.productId, productIds),
        eq(flashSale.active, true),
        gt(flashSale.endsAt, now)
      )
    );

  for (const row of rows) {
    const free =
      row.slots === null
        ? null
        : Math.max(row.slots - row.taken + (ownSlots.get(row.itemId) ?? 0), 0);
    const list = offers.get(row.productId) ?? [];
    list.push({
      itemId: row.itemId,
      saleId: row.saleId,
      salePrice: row.salePrice,
      slots: row.slots,
      remaining: free,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
    });
    offers.set(row.productId, list);
  }
  return offers;
}

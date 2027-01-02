import "server-only";
import { and, asc, eq, gt } from "drizzle-orm";
import type { Db } from "../db-types";
import { listProducts } from "../catalog/queries";
import type { ProductCard } from "../catalog/types";
import { flashSale, flashSaleItem } from "../schema";

export type SaleView = {
  id: number;
  name: string;
  startsAt: string;
  endsAt: string;
  /** Products on sale in this sale, that the shop shows. */
  products: ProductCard[];
};

/**
 * The sales that are on or not over yet, split at `now`. The page is cached,
 * so the browser checks the time again with the clock of the server.
 */
export async function listSales(
  db: Db,
  now: Date
): Promise<{ running: SaleView[]; upcoming: SaleView[]; asOf: string }> {
  const sales = await db
    .select()
    .from(flashSale)
    .where(and(eq(flashSale.active, true), gt(flashSale.endsAt, now)))
    .orderBy(asc(flashSale.startsAt), asc(flashSale.id));
  if (sales.length === 0) return { running: [], upcoming: [], asOf: now.toISOString() };

  const items = await db
    .select({ saleId: flashSaleItem.saleId, productId: flashSaleItem.productId })
    .from(flashSaleItem);
  const products = await listProducts(db);

  const views = sales.map((sale): SaleView => {
    const ids = new Set(
      items.filter((item) => item.saleId === sale.id).map((i) => i.productId)
    );
    return {
      id: sale.id,
      name: sale.name,
      startsAt: sale.startsAt.toISOString(),
      endsAt: sale.endsAt.toISOString(),
      products: products.filter(({ id }) => ids.has(id)),
    };
  });
  // A sale whose products the shop does not show has nothing to show.
  const shown = views.filter((view) => view.products.length > 0);
  return {
    running: shown.filter((view) => Date.parse(view.startsAt) <= now.getTime()),
    upcoming: shown.filter((view) => Date.parse(view.startsAt) > now.getTime()),
    asOf: now.toISOString(),
  };
}

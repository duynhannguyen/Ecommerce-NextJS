import "server-only";
import { and, desc, eq, gte, inArray } from "drizzle-orm";
import type { Db } from "../db-types";
import { orderProduct, orders } from "../schema";
import { lineQuery, orderAmount, PAID_VALUES, toOrderLine } from "./list";

/** One entry per paid order, not per line. */
export async function listRevenue(
  db: Db,
  since: Date
): Promise<{ date: Date; revenue: number }[]> {
  const rows = await db
    .select({
      created: orders.created,
      amount: orders.amount,
      total: orders.total,
    })
    .from(orders)
    .where(
      and(inArray(orders.status, PAID_VALUES), gte(orders.created, since))
    );
  return rows.map((row) => ({
    date: row.created!,
    revenue: orderAmount(row),
  }));
}

/** The newest lines of paid orders. Of the buyer, only name and image. */
export async function listRecentSales(db: Db, limit = 10) {
  const newest = await db
    .select({ id: orderProduct.id })
    .from(orderProduct)
    .innerJoin(orders, eq(orders.id, orderProduct.orderId))
    .where(inArray(orders.status, PAID_VALUES))
    .orderBy(desc(orders.created), desc(orders.id), desc(orderProduct.id))
    .limit(limit);
  if (newest.length === 0) return [];
  const ids = newest.map(({ id }) => id);

  const rows = await db.query.orderProduct.findMany({
    where: inArray(orderProduct.id, ids),
    columns: lineQuery.columns,
    with: {
      ...lineQuery.with,
      orders: {
        columns: {},
        with: { user: { columns: { name: true, image: true } } },
      },
    },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));

  return ids.map((id) => {
    const row = byId.get(id)!;
    return {
      ...toOrderLine(row),
      orderId: row.orderId,
      customer: { name: row.orders.user.name, image: row.orders.user.image },
    };
  });
}

export type Sale = Awaited<ReturnType<typeof listRecentSales>>[number];

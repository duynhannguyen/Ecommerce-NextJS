import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { BoughtThing } from "@/lib/town/me";
import { pictureShape } from "@/lib/tile-color";
import type { Db } from "../db-types";
import { lineQuery, PAID_VALUES, toOrderLine } from "../orders/list";
import { orders } from "../schema";

const kindOf = (category: string | undefined): BoughtThing["kind"] => {
  const shape = pictureShape(category);
  if (shape.fit === "contain") return "thing";
  return shape.ratio === "2/3" ? "book" : "notebook";
};

/** The products of the paid orders, the newest first, each one once. */
export async function listBought(
  db: Db,
  userId: string,
): Promise<BoughtThing[]> {
  const rows = await db.query.orders.findMany({
    columns: { id: true },
    where: and(eq(orders.userId, userId), inArray(orders.status, PAID_VALUES)),
    orderBy: [desc(orders.created), desc(orders.id)],
    with: {
      orderProduct: {
        columns: { ...lineQuery.columns, productId: true },
        with: {
          ...lineQuery.with,
          product: {
            columns: { title: true },
            with: { category: { columns: { slug: true } } },
          },
        },
      },
    },
  });
  const things = new Map<number, BoughtThing>();
  for (const { orderProduct } of rows) {
    for (const row of [...orderProduct].sort((a, b) => a.id - b.id)) {
      if (things.has(row.productId)) continue;
      const { title, image } = toOrderLine(row);
      things.set(row.productId, {
        productId: row.productId,
        title,
        image,
        kind: kindOf(row.product.category?.slug),
      });
    }
  }
  return Array.from(things.values());
}

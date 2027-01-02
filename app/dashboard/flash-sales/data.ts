import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/server/db-types";
import { Product, productVariants } from "@/server/schema";

export type ProductChoice = {
  id: number;
  title: string;
  price: number;
  /** The sum of the stock. null: some variant has no stock count. */
  stock: number | null;
};

/** The products an admin can put in a sale. */
export async function listProductChoices(db: Db): Promise<ProductChoice[]> {
  const rows = await db
    .select({
      id: Product.id,
      title: Product.title,
      price: Product.price,
      stock: sql<number | null>`case when bool_or(${productVariants.stock} is null) then null else coalesce(sum(${productVariants.stock}), 0) end`,
      variants: sql<number>`count(${productVariants.id})`,
    })
    .from(Product)
    .leftJoin(productVariants, eq(productVariants.productId, Product.id))
    .groupBy(Product.id)
    .orderBy(asc(Product.title));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    price: Math.round(row.price),
    stock: Number(row.variants) === 0 ? 0 : row.stock === null ? null : Number(row.stock),
  }));
}

"use server";

import { adminAction } from "../safe-action";
import * as z from "zod";
import { db } from "..";
import { eq } from "drizzle-orm";
import { productVariants } from "../schema";
import algoliasearch from "algoliasearch";
import {
  HAS_ORDERS_ERROR,
  hasOrders,
  isForeignKeyError,
} from "../catalog/guards";
import { productPages, revalidateProductPages } from "../catalog/revalidate";
import { touchProduct } from "../catalog/touch";

const client = algoliasearch(
  process.env.NEXT_PUBLIC_ALGOLIA_ID!,
  process.env.ALGOLIA_ADMIN!
);

const algoliaIndex = client.initIndex("products");

const deleteVariant = adminAction
  .schema(z.object({ id: z.number() }))
  .action(async ({ parsedInput: { id } }) => {
    try {
      if (await hasOrders(db, { variantId: id })) {
        return { error: HAS_ORDERS_ERROR };
      }
      const deletedVariant = await db
        .delete(productVariants)
        .where(eq(productVariants.id, id))
        .returning();

      algoliaIndex.deleteObject(deletedVariant[0].id.toString());

      await touchProduct(db, deletedVariant[0].productId);
      const pages = await productPages(db, deletedVariant[0].productId);
      // The deleted variant had a page of its own.
      pages.variantIds.push(id);
      revalidateProductPages(pages);
      return { success: `Đã xóa phân loại ${deletedVariant[0].productType}.` };
    } catch (error) {
      if (isForeignKeyError(error)) return { error: HAS_ORDERS_ERROR };
      return { error: "Không xóa được phân loại." };
    }
  });

export { deleteVariant };

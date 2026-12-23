"use server";

import { adminAction } from "../admin-action";
import * as z from "zod";
import { db } from "..";
import { eq } from "drizzle-orm";
import { productVariants } from "../schema";
import { revalidatePath } from "next/cache";
import algoliasearch from "algoliasearch";

const client = algoliasearch(
  process.env.NEXT_PUBLIC_ALGOLIA_ID!,
  process.env.ALGOLIA_ADMIN!
);

const algoliaIndex = client.initIndex("products");

const deleteVariant = adminAction
  .schema(z.object({ id: z.number() }))
  .action(async ({ parsedInput: { id } }) => {
    try {
      const deletedVariant = await db
        .delete(productVariants)
        .where(eq(productVariants.id, id))
        .returning();

      algoliaIndex.deleteObject(deletedVariant[0].id.toString());

      revalidatePath("/dashboard/products");
      return { success: `Deleted ${deletedVariant[0].productType} ` };
    } catch (error) {
      return { error: "Failed to delete variant" };
    }
  });

// Not "export const": Next.js 14 then makes the handler below it a public
// endpoint of its own, which skips the schema and the permission check.
export { deleteVariant };

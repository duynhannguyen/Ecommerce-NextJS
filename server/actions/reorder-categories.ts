"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { moveCategory } from "@/lib/move-category";
import { ReorderCategorySchema } from "@/types/category-schema";
import { db } from "..";
import { revalidateCatalog, revalidateNavigation } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { category } from "../schema";
import { runTx } from "../tx";

const reorderCategories = adminAction
  .schema(ReorderCategorySchema)
  .action(async ({ parsedInput: { id, direction } }) => {
    const found = await runTx(async (tx) => {
      // The lock makes a second move wait for this one. It then reads the new
      // numbers, but Postgres sorted the rows before the wait. So the query
      // sorts only by id, which gives each move the same lock sequence, and
      // moveCategory sorts by order.
      const rows = await tx
        .select({ id: category.id, order: category.order })
        .from(category)
        .orderBy(asc(category.id))
        .for("update");
      const changes = moveCategory(rows, id, direction);
      if (!changes) return false;
      for (const { id, order } of changes) {
        await tx.update(category).set({ order }).where(eq(category.id, id));
      }
      return true;
    });
    if (!found) return { error: "Không tìm thấy danh mục này." };

    const slugs = await db.select({ slug: category.slug }).from(category);
    for (const { slug } of slugs) revalidateCatalog({ category: slug });
    revalidatePath("/dashboard/categories");
    revalidateNavigation();
    return { success: "Đã đổi thứ tự." };
  });

export { reorderCategories };

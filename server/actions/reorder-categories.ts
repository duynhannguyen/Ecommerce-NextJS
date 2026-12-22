"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { ReorderCategorySchema } from "@/types/category-schema";
import { db } from "..";
import { revalidateCatalog } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { category } from "../schema";
import { runTx } from "../tx";

const reorderCategories = adminAction
  .schema(ReorderCategorySchema)
  .action(async ({ parsedInput: { id, direction } }) => {
    const found = await runTx(async (tx) => {
      // The lock makes a second move wait for this one.
      const rows = await tx
        .select({ id: category.id, order: category.order })
        .from(category)
        .orderBy(asc(category.order), asc(category.id))
        .for("update");
      const from = rows.findIndex((row) => row.id === id);
      if (from < 0) return false;

      const to = from + (direction === "up" ? -1 : 1);
      if (to < 0 || to >= rows.length) return true;
      [rows[from], rows[to]] = [rows[to], rows[from]];
      // Number all of them: equal numbers would not keep the new order.
      for (const [order, row] of Array.from(rows.entries())) {
        if (row.order === order) continue;
        await tx
          .update(category)
          .set({ order })
          .where(eq(category.id, row.id));
      }
      return true;
    });
    if (!found) return { error: "Không tìm thấy danh mục này." };

    const slugs = await db.select({ slug: category.slug }).from(category);
    for (const { slug } of slugs) revalidateCatalog({ category: slug });
    revalidatePath("/dashboard/categories");
    return { success: "Đã đổi thứ tự." };
  });

export { reorderCategories };

"use server";

import { eq } from "drizzle-orm";
import { DeleteCategorySchema } from "@/types/category-schema";
import { db } from "..";
import {
  CATEGORY_HAS_PRODUCTS_ERROR,
  categoryHasProducts,
  isForeignKeyError,
} from "../catalog/guards";
import { revalidateCategory } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { category } from "../schema";

const deleteCategory = adminAction
  .schema(DeleteCategorySchema)
  .action(async ({ parsedInput: { id } }) => {
    try {
      if (await categoryHasProducts(db, id)) {
        return { error: CATEGORY_HAS_PRODUCTS_ERROR };
      }
      const [deleted] = await db
        .delete(category)
        .where(eq(category.id, id))
        .returning({ name: category.name, slug: category.slug });
      if (!deleted) return { error: "Không tìm thấy danh mục này." };
      await revalidateCategory(db, id, deleted.slug);
      return { success: `Đã xóa danh mục ${deleted.name}.` };
    } catch (error) {
      // A product moved in after the check.
      if (isForeignKeyError(error)) {
        return { error: CATEGORY_HAS_PRODUCTS_ERROR };
      }
      throw error;
    }
  });

export { deleteCategory };

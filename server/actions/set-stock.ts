"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { SetStockSchema } from "@/types/variant-schema";
import { db } from "..";
import { revalidateProduct } from "../catalog/revalidate";
import { touchProduct } from "../catalog/touch";
import { adminAction } from "../safe-action";
import { productVariants } from "../schema";

const setStock = adminAction
  .schema(SetStockSchema)
  .action(async ({ parsedInput: { variantId, stock, expected } }) => {
    // One conditional write: a number that the admin saw before a sale must
    // not come back over it.
    const [saved] = await db
      .update(productVariants)
      .set({ stock })
      .where(
        and(
          eq(productVariants.id, variantId),
          expected === null
            ? isNull(productVariants.stock)
            : eq(productVariants.stock, expected)
        )
      )
      .returning({ productId: productVariants.productId });

    if (saved) {
      await touchProduct(db, saved.productId);
      await revalidateProduct(db, saved.productId);
      return { success: "Đã lưu tồn kho.", stock };
    }

    const [current] = await db
      .select({ stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.id, variantId));
    if (!current) return { error: "Không tìm thấy phân loại này." };
    // The admin's page is older than the stock it shows.
    revalidatePath("/dashboard/products");
    const now =
      current.stock === null
        ? "đang chưa theo dõi"
        : `còn ${current.stock}`;
    return {
      error: `Tồn kho vừa thay đổi, hiện ${now}. Bạn kiểm tra rồi lưu lại nhé.`,
      stock: current.stock,
    };
  });

export { setStock };

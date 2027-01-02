"use server";

import { and, eq, isNotNull, ne } from "drizzle-orm";
import { slugify } from "@/lib/slug";
import { ProductSchema } from "@/types/product-shema";
import { db } from "..";
import { isForeignKeyError } from "../catalog/guards";
import {
  productPages,
  revalidateProduct,
  revalidateCatalog,
} from "../catalog/revalidate";
import { withFreeSlug } from "../catalog/slugs";
import { salePriceWarning } from "../flash-sale/warn";
import { adminAction } from "../safe-action";
import { Product } from "../schema";

/** Slugs of the other products. */
async function takenSlugs(exceptId?: number) {
  const rows = await db
    .select({ slug: Product.slug })
    .from(Product)
    .where(
      and(
        isNotNull(Product.slug),
        exceptId ? ne(Product.id, exceptId) : undefined
      )
    );
  return new Set(rows.map((row) => row.slug!));
}

const createProduct = adminAction
  .schema(ProductSchema)
  .action(
    async ({
      parsedInput: { id, descriptions, price, slug: typed, ...fields },
    }) => {
      const amount = parseInt(price.replace(/\./g, ""), 10);
      if (isNaN(amount) || amount < 0) return { error: "Giá không hợp lệ." };

      // A field that the form did not send is undefined: Drizzle skips it.
      const values = { ...fields, description: descriptions, price: amount };
      const manual = typed?.trim();

      try {
        if (id) {
          const [current] = await db
            .select({ slug: Product.slug })
            .from(Product)
            .where(eq(Product.id, id));
          if (!current) return { error: "Không tìm thấy sản phẩm này." };

          const before = await productPages(db, id);
          const update = (slug?: string) =>
            db
              .update(Product)
              .set({ ...values, slug })
              .where(eq(Product.id, id));
          // A new title keeps the link. A row without a slug gets one now.
          if (manual || current.slug === null) {
            await withFreeSlug(
              slugify(manual || values.title),
              () => takenSlugs(id),
              update
            );
          } else {
            await update();
          }
          revalidateCatalog(before);
          await revalidateProduct(db, id);
          const warning = await salePriceWarning(db, id, amount, new Date());
          return {
            success: [`Đã lưu sản phẩm ${values.title}.`, warning]
              .filter(Boolean)
              .join(" "),
          };
        }

        const [created] = await withFreeSlug(
          slugify(manual || values.title),
          () => takenSlugs(),
          (slug) =>
            db
              .insert(Product)
              .values({ ...values, slug })
              .returning({ id: Product.id })
        );
        await revalidateProduct(db, created.id);
        return { success: `Đã tạo sản phẩm ${values.title}.` };
      } catch (error) {
        if (!isForeignKeyError(error)) throw error;
        return {
          error: "Danh mục này không còn nữa. Bạn chọn danh mục khác nhé.",
        };
      }
    }
  );

export { createProduct };

"use server";

import { VariantSchema } from "@/types/variant-schema";
import { adminAction } from "../safe-action";
import { db } from "..";
import {
  productVariants,
  variantsImages,
  variantsTags,
} from "../schema";
import { eq } from "drizzle-orm";
import { revalidateProduct } from "../catalog/revalidate";
import { touchProduct } from "../catalog/touch";

const createVariant = adminAction
  .schema(VariantSchema)
  .action(
    async ({
      parsedInput: {
        color,
        editMode,
        id,
        label,
        productId,
        productType,
        stock,
        tag,
        variantImages: newImg,
      },
    }) => {
      try {
        if (editMode && id) {
          const editVariant = await db
            .update(productVariants)

            .set({
              color,
              label,
              productType,
              updated: new Date(),
            })
            .where(eq(productVariants.id, id))
            .returning();
          await db
            .delete(variantsTags)
            .where(eq(variantsTags.variantId, editVariant[0].id));
          await db.insert(variantsTags).values(
            tag.map((tags) => ({
              tag: tags,
              variantId: editVariant[0].id,
            }))
          );

          await db
            .delete(variantsImages)
            .where(eq(variantsImages.variantId, editVariant[0].id));
          await db.insert(variantsImages).values(
            newImg.map((img, idx) => ({
              name: img.name,
              size: img.size,
              variantId: editVariant[0].id,
              url: img.url,
              order: idx,
            }))
          );
          await touchProduct(db, editVariant[0].productId);
          await revalidateProduct(db, editVariant[0].productId);
          return { success: `Đã lưu phân loại ${productType}.` };
        }

        if (!editMode) {
          const newVariant = await db
            .insert(productVariants)
            .values({
              color,
              label,
              productType,
              productId,
              // Only a new variant takes this: the table edits stock later,
              // with a check for sales in between.
              stock: stock ?? null,
            })
            .returning();

          await db.insert(variantsTags).values(
            tag.map((tags) => ({
              tag: tags,
              variantId: newVariant[0].id,
            }))
          );
          await db.insert(variantsImages).values(
            newImg.map((img, idx) => ({
              name: img.name,
              size: img.size,
              variantId: newVariant[0].id,
              url: img.url,
              order: idx,
            }))
          );
          await touchProduct(db, newVariant[0].productId);
          await revalidateProduct(db, newVariant[0].productId);
          return { success: `Đã thêm phân loại ${productType}.` };
        }
      } catch (error) {
        return { error: "Chưa lưu được phân loại. Bạn thử lại nhé." };
      }
    }
  );

export { createVariant };

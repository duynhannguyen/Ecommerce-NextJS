"use server";

import { discountCodeSchema } from "@/types/discount-code-schema";
import { adminAction } from "../safe-action";
import { db } from "..";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { discountCode, discountCodeProduct } from "../schema";
import { errorKind } from "../orders/log-failure";
import { runTx } from "../tx";

const addDiscountCode = adminAction
  .schema(discountCodeSchema)
  .action(
    async ({
      parsedInput: {
        couponCode,
        discountAmount,
        discountType,
        expiresAt,
        limit,
        allProduct,
        products,
      },
    }) => {
      const productIds = allProduct ? [] : Array.from(new Set(products));
      if (!allProduct && productIds.length === 0) {
        return {
          error: "Bạn chọn ít nhất một sản phẩm, hoặc áp dụng cho tất cả.",
        };
      }
      try {
        const [existing] = await db
          .select({ id: discountCode.id })
          .from(discountCode)
          .where(
            sql`lower(trim(${discountCode.code})) = lower(${couponCode})`
          )
          .limit(1);
        if (existing) return { error: "Mã này đã có rồi." };

        // A coupon without its products would discount nothing.
        await runTx(async (tx) => {
          const [saved] = await tx
            .insert(discountCode)
            .values({
              code: couponCode,
              discountAmount,
              discountType,
              limit,
              expiresAt,
              allProducts: allProduct,
            })
            .returning({ id: discountCode.id });
          if (productIds.length > 0) {
            await tx.insert(discountCodeProduct).values(
              productIds.map((productId) => ({
                discountCodeId: saved.id,
                productId,
              }))
            );
          }
        });
        revalidatePath("/dashboard/coupon");
        // The product pages list the coupons.
        revalidatePath("/san-pham/[slug]", "page");
        return { success: "Đã tạo mã giảm giá." };
      } catch (error) {
        console.error("Could not create a coupon", errorKind(error));
        return { error: "Chưa tạo được mã. Bạn thử lại nhé." };
      }
    }
  );

export { addDiscountCode };

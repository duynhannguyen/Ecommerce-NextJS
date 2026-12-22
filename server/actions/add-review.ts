"use server";

import { ReviewSchema } from "@/types/reviews-schema";
import { userAction } from "../safe-action";
import { db } from "..";
import { and, eq } from "drizzle-orm";
import { Product, reviews } from "../schema";
import { revalidateProduct } from "../catalog/revalidate";

const addReviews = userAction
  .schema(ReviewSchema)
  .action(async ({ parsedInput: { comments, rating, productId }, ctx }) => {
    const product = await db.query.Product.findFirst({
      where: eq(Product.id, productId),
      columns: { hidden: true },
    });
    if (!product || product.hidden) {
      return { error: "Sản phẩm này không còn nữa." };
    }

    const exitstingReview = await db.query.reviews.findFirst({
      where: and(
        eq(reviews.userId, ctx.userId),
        eq(reviews.productId, productId)
      ),
    });
    if (exitstingReview) {
      return { error: "Bạn đã đánh giá sản phẩm này rồi." };
    }

    await db
      .insert(reviews)
      .values({ userId: ctx.userId, productId, comments, rating });
    await revalidateProduct(db, productId);

    return { success: "Cảm ơn bạn đã đánh giá." };
  });

export { addReviews };

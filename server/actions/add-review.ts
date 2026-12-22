"use server";

import { ReviewSchema } from "@/types/reviews-schema";
import { userAction } from "../safe-action";
import { db } from "..";
import { and, eq } from "drizzle-orm";
import { reviews } from "../schema";
import { revalidateTag } from "next/cache";

export const addReviews = userAction
  .schema(ReviewSchema)
  .action(async ({ parsedInput: { comments, rating, productId }, ctx }) => {
    try {
      const exitstingReview = await db.query.reviews.findFirst({
        where: and(
          eq(reviews.userId, ctx.userId),
          eq(reviews.productId, productId)
        ),
      });

      if (exitstingReview) {
        return { error: "You already reviewd this product" };
      }

      const newReview = await db
        .insert(reviews)
        .values({
          userId: ctx.userId,
          productId,
          comments,
          rating,
        })
        .returning();

      revalidateTag(`/dashboard/${productId}`);

      return { success: newReview[0] };
    } catch (error) {
      return { error: JSON.stringify(error) };
    }
  });

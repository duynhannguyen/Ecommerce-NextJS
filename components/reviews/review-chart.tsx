"use client";

import { ReviewsWithUser } from "@/lib/infer-type";
import { Card, CardDescription, CardTitle } from "../ui/card";
import { getReviewAvarage } from "@/lib/review-avarage";
import { useMemo } from "react";
import { Progress } from "@/components/ui/progress";

export default function ReviewChart({
  reviews,
}: {
  reviews: ReviewsWithUser[];
}) {
  const getRatingByStars = useMemo(() => {
    const ratingValues = Array.from({ length: 5 }, () => 0);
    const totalReviews = reviews.length;
    if (totalReviews === 0) return ratingValues;

    reviews.forEach((review) => {
      const star = Math.round(review.rating);
      if (star >= 1 && star <= 5) {
        ratingValues[star - 1]++;
      }
    });
    return ratingValues.map((rating) => (rating / totalReviews) * 100);
  }, [reviews]);

  const totalRating =
    reviews.length > 0
      ? getReviewAvarage(reviews.map((rating) => rating.rating))
      : 0;

  return (
    <Card className="flex flex-col gap-4 rounded-md p-8">
      <div className="flex flex-col gap-2">
        <CardTitle>Product Rating:</CardTitle>
        <CardDescription className="text-lg font-medium tabular-nums">
          {totalRating.toFixed(1)} stars
        </CardDescription>
      </div>
      {getRatingByStars.map((rating, index) => (
        <div key={index} className="flex items-center justify-between gap-3">
          <p className="flex w-14 shrink-0 gap-1 text-xs font-medium tabular-nums">
            {index + 1} <span>{index === 0 ? "star" : "stars"}</span>
          </p>
          <Progress value={rating} />
        </div>
      ))}
    </Card>
  );
}

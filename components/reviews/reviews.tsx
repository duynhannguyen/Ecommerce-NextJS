"use client";

import { ReviewsWithUser } from "@/lib/infer-type";
import { motion } from "framer-motion";
import { Card } from "../ui/card";
import Image from "next/image";
import { formatDistance } from "date-fns";
import Stars from "./stars";
import { useEffect, useState } from "react";

export default function Review({ reviews }: { reviews: ReviewsWithUser[] }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <motion.div className="flex flex-col gap-4">
      {reviews.length === 0 && (
        <p className="py-2 font-medium text-muted-foreground">No reviews yet</p>
      )}
      {reviews.map((review) => (
        <Card key={review.id} className="p-4">
          <div className="flex items-center gap-2">
            {review.user.image ? (
              <Image
                className="h-8 w-8 rounded-full object-cover"
                width={32}
                height={32}
                alt={review.user.name ?? "Reviewer"}
                src={review.user.image}
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary">
                {(review.user.name ?? "U").charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold">{review.user.name}</p>
              <div className="flex items-center gap-2">
                <Stars rating={review.rating} />
                {mounted && review.created ? (
                  <p className="text-xs font-medium text-muted-foreground">
                    {formatDistance(new Date(review.created), new Date(), {
                      addSuffix: true,
                    })}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          <p className="py-2 font-medium">{review.comments}</p>
        </Card>
      ))}
    </motion.div>
  );
}

import Image from "next/image";
import { formatDateTime } from "@/lib/format-date";
import type { ReviewView } from "@/server/catalog/types";
import { Card } from "../ui/card";
import Stars from "./stars";

export default function ReviewList({ reviews }: { reviews: ReviewView[] }) {
  return (
    <div className="flex flex-col gap-4 py-4">
      {reviews.length === 0 && (
        <p className="py-2 font-medium text-muted-foreground">
          Chưa có đánh giá. Bạn viết đánh giá đầu tiên nhé.
        </p>
      )}
      {reviews.map((review) => (
        <Card key={review.id} className="p-4">
          <div className="flex items-center gap-2">
            {review.image ? (
              <Image
                className="h-8 w-8 rounded-full object-cover"
                width={32}
                height={32}
                alt=""
                src={review.image}
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-xs font-bold text-primary"
              >
                {review.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold">{review.name}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Stars rating={review.rating} />
                <time
                  dateTime={review.createdAt}
                  className="text-xs font-medium text-muted-foreground"
                >
                  {formatDateTime(new Date(review.createdAt))}
                </time>
              </div>
            </div>
          </div>
          <p className="py-2 [overflow-wrap:anywhere]">{review.comment}</p>
        </Card>
      ))}
    </div>
  );
}

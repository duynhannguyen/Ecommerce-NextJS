import { formatDateTime } from "@/lib/format-date";
import type { ReviewView } from "@/server/catalog/types";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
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
            {/* The letter stays when the picture is missing or broken. */}
            <Avatar aria-hidden="true" className="h-8 w-8">
              {review.image && (
                <AvatarImage
                  alt=""
                  className="object-cover"
                  src={review.image}
                />
              )}
              <AvatarFallback className="bg-primary/20 text-xs font-bold text-primary">
                {review.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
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

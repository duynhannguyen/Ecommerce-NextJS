import type { ReviewView } from "@/server/catalog/types";
import ReviewChart from "./review-chart";
import ReviewForm from "./review-form";
import ReviewList from "./reviews";

export default function Reviews({
  productId,
  reviews,
}: {
  productId: number;
  reviews: ReviewView[];
}) {
  return (
    <section className="py-8">
      <div className="flex flex-col justify-stretch gap-2 lg:flex-row lg:gap-12">
        <div className="min-w-0 flex-1">
          <h2 className="mb-4 text-2xl font-bold">Đánh giá sản phẩm</h2>
          <ReviewForm productId={productId} />
          <ReviewList reviews={reviews} />
        </div>
        {reviews.length > 0 && (
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <ReviewChart reviews={reviews} />
          </div>
        )}
      </div>
    </section>
  );
}

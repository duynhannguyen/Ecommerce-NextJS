import { pageDb } from "@/server";
import ReviewForm from "./review-form";
import Review from "./reviews";
import { desc, eq } from "drizzle-orm";
import { reviews } from "@/server/schema";
import ReviewChart from "./review-chart";

export default async function Reviews({ productId }: { productId: number }) {
  const data = await pageDb.query.reviews.findMany({
    // These rows go to the browser: never the whole user.
    with: { user: { columns: { name: true, image: true } } },
    where: eq(reviews.productId, productId),
    orderBy: [desc(reviews.created)],
  });
  return (
    <section className="py-4">
      <div className="flex gap-2 lg:gap-12 justify-stretch lg:flex-row flex-col ">
        <div className="flex-1 ">
          <h2 className="text-2xl font-bold mb-4 ">Product Reviews</h2>
          <ReviewForm />
          <Review reviews={data} />
        </div>

        <div className="flex-1 flex flex-col gap-2 ">
          {" "}
          <ReviewChart reviews={data} />
        </div>
      </div>
    </section>
  );
}

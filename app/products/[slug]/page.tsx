import AddCart from "@/components/cart/add-cart";
import Coupon from "@/components/products/coupon";
import ProductPick from "@/components/products/product-pick";
import { ProductShowCase } from "@/components/products/product-showcase";
import ProductType from "@/components/products/product-type";
import Reviews from "@/components/reviews/review";
import Stars from "@/components/reviews/stars";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/format-price";
import { parseId } from "@/lib/parse-id";
import { isCouponUsable } from "@/lib/pricing/coupon";
import { getReviewAvarage } from "@/lib/review-avarage";
import { pageDb } from "@/server";
import { productVariants } from "@/server/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

export const revalidate = 60;

export async function generateStaticParams() {
  const data = await pageDb.query.productVariants.findMany({
    columns: { id: true },
    orderBy: (productVariants, { desc }) => [desc(productVariants.id)],
  });

  if (data) {
    return data.map((variant) => ({
      slug: variant.id.toString(),
    }));
  }

  return [];
}

export default async function Page({ params }: { params: { slug: string } }) {
  const variantId = parseId(params.slug);
  if (variantId === null) {
    notFound();
  }

  const variant = await pageDb.query.productVariants.findFirst({
    where: eq(productVariants.id, variantId),
    with: {
      variantsImages: true,
      product: {
        with: {
          reviews: true,
          productVariants: {
            where: (sibling, { eq }) => eq(sibling.hidden, false),
            with: {
              variantsImages: true,
              variantsTags: true,
            },
          },
          productOnCode: {
            with: {
              codeOnProduct: true,
            },
          },
        },
      },
    },
  });

  if (!variant || variant.hidden || variant.product.hidden) {
    notFound();
  }

  // These rows go to the browser: only what the list shows.
  const now = new Date();
  const availableCode = variant.product.productOnCode
    .map(({ codeOnProduct }) => codeOnProduct)
    .filter((coupon) => isCouponUsable(coupon, now))
    .map(({ id, code }) => ({ id, code }));

  const reviewAvg = getReviewAvarage(
    variant.product.reviews.map((rating) => rating.rating)
  );

  return (
    <main>
      <section className="flex flex-col gap-6 lg:flex-row lg:gap-12">
        <div className="flex-1">
          <ProductShowCase
            variants={variant.product.productVariants}
            defaultType={variant.productType}
          />
        </div>
        <div className="flex flex-1 flex-col">
          <h1 className="text-2xl font-bold">{variant.product.title}</h1>
          <div>
            <ProductType
              variants={variant.product.productVariants}
              defaultType={variant.productType}
            />
            <Stars
              rating={reviewAvg}
              totalReviews={variant.product.reviews.length}
            />
          </div>
          <Separator className="my-2" />
          <p className="py-2 text-2xl font-medium tabular-nums">
            {formatPrice(variant.product.price)}
          </p>
          <div
            dangerouslySetInnerHTML={{ __html: variant.product.description }}
          ></div>
          <p className="my-2 font-medium text-secondary-foreground">
            Available Colors
          </p>
          <div className="flex gap-4">
            {variant.product.productVariants.map((productVariant) => (
              <ProductPick
                key={productVariant.id}
                id={productVariant.id}
                productId={productVariant.productId}
                productType={productVariant.productType}
                color={productVariant.color}
                image={productVariant.variantsImages[0]?.url}
                price={variant.product.price}
                title={variant.product.title}
                defaultType={variant.productType}
              />
            ))}
          </div>

          <Coupon couponList={availableCode} />

          <AddCart
            key={variant.id}
            variantId={variant.id}
            name={`${variant.product.title} ${variant.productType}`}
          />
        </div>
      </section>
      <Reviews productId={variant.productId} />
    </main>
  );
}

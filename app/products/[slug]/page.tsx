import AddCart from "@/components/cart/add-cart";
import Coupon from "@/components/products/coupon";
import ProductPick from "@/components/products/product-pick";
import { ProductShowCase } from "@/components/products/product-showcase";
import ProductType from "@/components/products/product-type";
import Reviews from "@/components/reviews/review";
import Stars from "@/components/reviews/stars";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/format-price";
import { getReviewAvarage } from "@/lib/review-avarage";
import { db } from "@/server";
import { productVariants } from "@/server/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";

export const revalidate = 60;

export async function generateStaticParams() {
  const data = await db.query.productVariants.findMany({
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
  const variantId = Number(params.slug);
  if (Number.isNaN(variantId)) {
    notFound();
  }

  const variant = await db.query.productVariants.findFirst({
    where: eq(productVariants.id, variantId),
    with: {
      variantsImages: true,
      product: {
        with: {
          reviews: true,
          productVariants: {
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

  if (!variant) {
    notFound();
  }

  const availableCode = variant.product.productOnCode.filter((code) => {
    const { codeOnProduct } = code;
    return (
      (codeOnProduct.expiresAt === null ||
        codeOnProduct.expiresAt > new Date()) &&
      (codeOnProduct.limit === null ||
        (codeOnProduct.uses !== null &&
          codeOnProduct.limit > codeOnProduct.uses))
    );
  });

  const reviewAvg = getReviewAvarage(
    variant.product.reviews.map((rating) => rating.rating)
  );
  const defaultImage = variant.variantsImages[0]?.url ?? "";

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
            id={variant.id}
            productId={variant.productId}
            title={variant.product.title}
            price={variant.product.price}
            type={variant.productType}
            image={defaultImage}
          />
        </div>
      </section>
      <Reviews productId={variant.productId} />
    </main>
  );
}

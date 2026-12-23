import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ProductFacts from "@/components/product/product-facts";
import ProductView from "@/components/product/product-view";
import Reviews from "@/components/reviews/review";
import Stars from "@/components/reviews/stars";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/format-price";
import { SITE } from "@/lib/site";
import { pageDb } from "@/server";
import { getProductBySlug, listProducts } from "@/server/catalog/queries";

export const revalidate = 60;
export const dynamicParams = true;

type Props = { params: { slug: string } };

/** generateMetadata and the page read once. */
const findProduct = cache((slug: string) => getProductBySlug(pageDb, slug));

export async function generateStaticParams() {
  const products = await listProducts(pageDb);
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await findProduct(params.slug);
  return product ? { title: `${product.title} | ${SITE.shortName}` } : {};
}

export default async function ProductPage({ params }: Props) {
  const product = await findProduct(params.slug);
  if (!product) notFound();
  const { category, rating } = product;

  return (
    <main className="py-4">
      <nav aria-label="Đường dẫn" className="mb-4 text-sm">
        <ol className="flex flex-wrap gap-2 text-muted-foreground">
          <li>
            <Link href="/" className="hover:underline">
              Trang chủ
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          {category && (
            <>
              <li>
                <Link
                  href={`/danh-muc/${category.slug}`}
                  className="hover:underline"
                >
                  {category.name}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
            </>
          )}
          <li aria-current="page" className="min-w-0 break-words text-foreground">
            {product.title}
          </li>
        </ol>
      </nav>
      <ProductView
        title={product.title}
        variants={product.variants}
        coupons={product.coupons}
        header={
          <div>
            <h1 className="break-words text-2xl font-bold">{product.title}</h1>
            {rating && (
              <Stars rating={rating.average} totalReviews={rating.count} />
            )}
            <Separator className="my-2" />
            <p className="text-2xl font-medium tabular-nums">
              {formatPrice(product.price)}
            </p>
          </div>
        }
      >
        <div
          className="break-words [&_img]:h-auto [&_img]:max-w-full"
          dangerouslySetInnerHTML={{ __html: product.descriptionHtml }}
        />
        <ProductFacts product={product} />
      </ProductView>
      <Reviews productId={product.id} reviews={product.reviews} />
    </main>
  );
}

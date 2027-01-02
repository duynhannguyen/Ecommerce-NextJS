import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import ProductGrid from "@/components/catalog/product-grid";
import SalePrice from "@/components/flash-sale/sale-price";
import ProductFacts from "@/components/product/product-facts";
import ProductView from "@/components/product/product-view";
import Reviews from "@/components/reviews/review";
import Stars from "@/components/reviews/stars";
import JsonLd from "@/components/seo/json-ld";
import { demoteH1 } from "@/lib/plain-text";
import { breadcrumbJsonLd, productJsonLd } from "@/lib/seo/json-ld";
import { productMetadata } from "@/lib/seo/metadata";
import { getSiteUrl } from "@/lib/site";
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
  return product ? productMetadata(product) : {};
}

export default async function ProductPage({ params }: Props) {
  const product = await findProduct(params.slug);
  if (!product) notFound();
  const { category, rating } = product;
  const siteUrl = getSiteUrl();
  const breadcrumb = [
    { name: "Trang chủ", path: "/" },
    ...(category
      ? [{ name: category.name, path: `/categories/${category.slug}` }]
      : []),
    { name: product.title, path: `/product/${product.slug}` },
  ];
  const description = demoteH1(product.descriptionHtml);
  const related = category
    ? (await listProducts(pageDb, { categorySlug: category.slug }))
        .filter(({ id }) => id !== product.id)
        .slice(0, 4)
    : [];

  return (
    <div className="py-4">
      <JsonLd
        data={productJsonLd(
          product,
          siteUrl,
          // The time of the cached read.
          new Date(product.asOf ?? product.updatedAt),
        )}
      />
      <JsonLd data={breadcrumbJsonLd(breadcrumb, siteUrl)} />
      <nav aria-label="Đường dẫn" className="mb-4 text-sm">
        <ol className="flex flex-wrap gap-2 text-muted-foreground">
          <li>
            <Link href="/" className="-my-[13px] inline-block py-[13px] hover:underline">
              Trang chủ
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          {category && (
            <>
              <li>
                <Link
                  href={`/categories/${category.slug}`}
                  className="-my-[13px] inline-block py-[13px] hover:underline"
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
        price={product.price}
        offers={product.offers}
        asOf={product.asOf}
        category={category}
        variants={product.variants}
        coupons={product.coupons}
        header={
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-bold [overflow-wrap:anywhere] md:text-3xl">
              {product.title}
            </h1>
            {rating && (
              <Stars rating={rating.average} totalReviews={rating.count} />
            )}
            <SalePrice
              price={product.price}
              offers={product.offers}
              asOf={product.asOf}
              size="lg"
              detail
            />
          </div>
        }
      />
      <div className="mt-10 flex flex-col gap-8">
        <section aria-labelledby="facts-title">
          <h2 id="facts-title" className="mb-3 text-2xl font-bold">
            Thông tin sản phẩm
          </h2>
          <ProductFacts product={product} />
        </section>
        {description && (
          <section aria-labelledby="description-title">
            <h2 id="description-title" className="mb-3 text-2xl font-bold">
              Mô tả
            </h2>
            <div
              className="max-w-[68ch] space-y-3 [overflow-wrap:anywhere] [&_img]:h-auto [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: description }}
            />
          </section>
        )}
      </div>
      <Reviews productId={product.id} reviews={product.reviews} />
      {related.length > 0 && (
        <section aria-labelledby="related-title" className="py-4">
          <h2 id="related-title" className="mb-4 text-2xl font-bold">
            Cùng danh mục
          </h2>
          <ProductGrid products={related} heading="h3" lead={false} />
        </section>
      )}
    </div>
  );
}

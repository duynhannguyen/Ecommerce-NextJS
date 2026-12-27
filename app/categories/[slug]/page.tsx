import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import FilterBar from "@/components/catalog/filter-bar";
import ProductGrid from "@/components/catalog/product-grid";
import JsonLd from "@/components/seo/json-ld";
import { breadcrumbJsonLd } from "@/lib/seo/json-ld";
import { categoryMetadata } from "@/lib/seo/metadata";
import { getSiteUrl } from "@/lib/site";
import { TILE_CLASS } from "@/lib/tile-color";
import { pageDb } from "@/server";
import { listCategoryLinks, listProducts } from "@/server/catalog/queries";

export const revalidate = 60;
export const dynamicParams = true;

type Props = { params: { slug: string } };

export async function generateStaticParams() {
  const categories = await listCategoryLinks(pageDb);
  return categories.map(({ slug }) => ({ slug }));
}

/** generateMetadata and the page read once. */
const findCategory = cache(async (slug: string) => {
  const categories = await listCategoryLinks(pageDb);
  return categories.find((category) => category.slug === slug);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = await findCategory(params.slug);
  return category ? categoryMetadata(category) : {};
}

export default async function CategoryPage({ params }: Props) {
  const category = await findCategory(params.slug);
  if (!category) notFound();
  const products = await listProducts(pageDb, { categorySlug: category.slug });

  return (
    <div className="py-4">
      <JsonLd
        data={breadcrumbJsonLd(
          [
            { name: "Trang chủ", path: "/" },
            { name: category.name, path: `/categories/${category.slug}` },
          ],
          getSiteUrl(),
        )}
      />
      <nav aria-label="Đường dẫn" className="mb-4 text-sm">
        <ol className="flex flex-wrap gap-2 text-muted-foreground">
          <li>
            <Link href="/" className="-my-[13px] inline-block py-[13px] hover:underline">
              Trang chủ
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            {category.name}
          </li>
        </ol>
      </nav>
      {/* Ink on every category color passes in both themes. */}
      <div
        className={`rounded-tile px-5 py-6 [overflow-wrap:anywhere] md:px-8 md:py-8 ${TILE_CLASS[category.color]}`}
      >
        <h1 className="text-3xl font-extrabold leading-tight md:text-4xl">
          {category.name}
        </h1>
        {category.description && (
          <p className="mt-2 max-w-prose">{category.description}</p>
        )}
      </div>
      <div className="mt-6">
        {products.length === 0 ? (
          <p className="py-16 text-center text-muted-foreground">
            Chưa có món nào trong danh mục này.
          </p>
        ) : (
          // The filter reads the URL. The HTML has every product, and room
          // for the filter row.
          <Suspense
            fallback={
              <>
                <div className="mb-6 h-11" />
                <ProductGrid products={products} />
              </>
            }
          >
            <FilterBar products={products} />
          </Suspense>
        )}
      </div>
    </div>
  );
}

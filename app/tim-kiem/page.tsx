import type { Metadata } from "next";
import CategoryLinks from "@/components/catalog/category-links";
import ProductGrid from "@/components/catalog/product-grid";
import SearchBox from "@/components/catalog/search-box";
import { SITE } from "@/lib/site";
import { db } from "@/server";
import { listCategoryLinks, listProducts } from "@/server/catalog/queries";
import { normalizeQuery, searchWithMatch } from "@/server/catalog/search";

export const metadata: Metadata = {
  title: `Tìm kiếm | ${SITE.shortName}`,
  robots: { index: false, follow: true },
};

type Props = { searchParams: { q?: string | string[] } };

export default async function SearchPage({ searchParams }: Props) {
  const { q } = searchParams;
  const query = normalizeQuery((Array.isArray(q) ? q[0] : q) ?? "");
  const { products: found, exact } = await searchWithMatch(db, query);
  const nothing = found.length === 0;
  const [categories, newest] = nothing
    ? await Promise.all([listCategoryLinks(db), listProducts(db, {}, 4)])
    : [[], []];

  return (
    <main className="py-4">
      <SearchBox defaultValue={query} />
      <h1 className="break-words text-2xl font-bold">
        {!query
          ? "Tìm kiếm"
          : nothing
            ? `Không tìm thấy "${query}"`
            : exact
              ? `Kết quả cho "${query}"`
              : `Không có kết quả đúng cho "${query}". Có thể bạn tìm:`}
      </h1>
      {nothing ? (
        <>
          <CategoryLinks categories={categories} />
          {newest.length > 0 && (
            <>
              <p className="mb-4 font-semibold">Món mới</p>
              <ProductGrid products={newest} />
            </>
          )}
        </>
      ) : (
        <div className="mt-6">
          <ProductGrid products={found} />
        </div>
      )}
    </main>
  );
}

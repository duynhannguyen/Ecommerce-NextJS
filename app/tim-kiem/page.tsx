import type { Metadata } from "next";
import Link from "next/link";
import ProductGrid from "@/components/catalog/product-grid";
import { buttonVariants } from "@/components/ui/button";
import { db } from "@/server";
import { listProducts } from "@/server/catalog/queries";
import { normalizeQuery } from "@/lib/search-query";
import { searchWithMatch } from "@/server/catalog/search";
import { errorKind } from "@/server/orders/log-failure";

export const metadata: Metadata = {
  title: "Tìm kiếm",
  alternates: { canonical: "/tim-kiem" },
  robots: { index: false, follow: true },
};

type Props = { searchParams: { q?: string | string[] } };

/** Null when the database did not answer: the page says so and stays whole. */
async function search(query: string) {
  try {
    const result = await searchWithMatch(db, query);
    const newest =
      result.products.length === 0 ? await listProducts(db, {}, 4) : [];
    return { ...result, newest };
  } catch (error) {
    console.error("Search failed", errorKind(error));
    return null;
  }
}

const heading = "text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]";

export default async function SearchPage({ searchParams }: Props) {
  const { q } = searchParams;
  const query = normalizeQuery((Array.isArray(q) ? q[0] : q) ?? "");
  const result = await search(query);

  if (!result) {
    return (
      <div className="flex flex-col items-start gap-4 py-4">
        <h1 className={heading}>Chưa tìm được, thử lại</h1>
        {/* A full load: a link to the same URL would keep this answer. */}
        <a
          href={`/tim-kiem?q=${encodeURIComponent(query)}`}
          className={buttonVariants()}
        >
          Thử lại
        </a>
        <Link href="/" className="underline underline-offset-4">
          Về trang chủ
        </Link>
      </div>
    );
  }

  const { products: found, exact, newest } = result;
  const nothing = found.length === 0;

  return (
    <div className="py-4">
      <h1 className={heading}>
        {!query
          ? "Tìm kiếm"
          : nothing
            ? `Không tìm thấy "${query}"`
            : exact
              ? `Kết quả cho "${query}"`
              : `Không có kết quả đúng cho "${query}". Có thể bạn tìm:`}
      </h1>
      {nothing ? (
        newest.length > 0 && (
          <div className="mt-6">
            <p className="mb-4 font-semibold">Món mới</p>
            <ProductGrid products={newest} />
          </div>
        )
      ) : (
        <div className="mt-6">
          <ProductGrid products={found} />
        </div>
      )}
    </div>
  );
}

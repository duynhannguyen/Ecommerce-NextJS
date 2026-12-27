import Link from "next/link";
import type { ReactNode } from "react";
import type { ProductDetail } from "@/server/catalog/types";

export default function ProductFacts({ product }: { product: ProductDetail }) {
  const { category, variants } = product;
  const rows: [string, ReactNode][] = [
    ["Tác giả", product.author],
    ["Nhà xuất bản", product.publisher],
    ["Thương hiệu", product.brand],
    ["Mã GTIN", product.gtin],
    [
      "Danh mục",
      category && (
        <Link href={`/categories/${category.slug}`} className="-my-[13px] inline-block min-w-11 py-[13px] underline">
          {category.name}
        </Link>
      ),
    ],
    ["Phân loại", variants.map(({ label }) => label).join(", ")],
  ];

  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
      {rows
        .filter(([, value]) => value)
        .map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted-foreground">{term}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

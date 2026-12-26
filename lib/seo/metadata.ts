// Page metadata. The root layout adds "| Gấp Trang" to each title, sets
// metadataBase for the canonical paths and fills Open Graph. A page must not
// set `openGraph`: it would replace that object and lose the share picture.
import type { Metadata } from "next";
import { formatPrice } from "@/lib/format-price";
import { excerpt } from "@/lib/plain-text";
import { SITE } from "@/lib/site";
import type { CategoryView, ProductDetail } from "@/server/catalog/types";

export function productMetadata(p: ProductDetail): Metadata {
  const by = p.author ? ` của ${p.author}` : "";
  return {
    title: p.author ? `${p.title}, ${p.author}` : p.title,
    description: excerpt(
      p.descriptionText ||
        `${p.title}${by}, giá ${formatPrice(p.price)} tại ${SITE.name}.`,
    ),
    alternates: { canonical: `/product/${p.slug}` },
  };
}

export function categoryMetadata(
  c: Pick<CategoryView, "name" | "slug" | "description">,
): Metadata {
  return {
    title: c.name,
    description: excerpt(c.description || `Danh mục ${c.name} tại ${SITE.name}.`),
    alternates: { canonical: `/categories/${c.slug}` },
  };
}

import type { CatalogFilter } from "@/server/catalog/types";

// The server query and the filter bar both use this file, so their results
// cannot differ.

type UrlFilter = Omit<CatalogFilter, "categorySlug">;

export const SORTS = [
  { value: "moi-nhat", label: "Mới nhất" },
  { value: "gia-tang", label: "Giá thấp đến cao" },
  { value: "gia-giam", label: "Giá cao đến thấp" },
] as const;

/** Two tags that differ only in case are one. Accents make another word. */
const tagKey = (tag: string) => tag.normalize("NFC").trim().toLowerCase();

export function uniqueTags(tags: string[]): string[] {
  const byKey = new Map<string, string>();
  for (const tag of tags) {
    const key = tagKey(tag);
    if (key && !byKey.has(key)) byKey.set(key, tag.trim());
  }
  return Array.from(byKey.values()).sort((a, b) => a.localeCompare(b, "vi"));
}

type Filterable = {
  id: number;
  price: number;
  tags: string[];
  category: { slug: string } | null;
  variants: { stock: number | null }[];
};

/** Keeps the order of `products` (newest first) unless a price sort is set. */
export function applyFilter<T extends Filterable>(
  products: T[],
  { categorySlug, tag, inStock, min, max, sort }: CatalogFilter,
): T[] {
  const wantedTag = tag && tagKey(tag);
  const low = Number.isFinite(min) ? min! : -Infinity;
  const high = Number.isFinite(max) ? max! : Infinity;
  const found = products.filter(
    (product) =>
      (!categorySlug || product.category?.slug === categorySlug) &&
      (!wantedTag || product.tags.some((t) => tagKey(t) === wantedTag)) &&
      (!inStock ||
        product.variants.some((v) => v.stock === null || v.stock > 0)) &&
      product.price >= low &&
      product.price <= high,
  );
  if (sort === "gia-tang") {
    found.sort((a, b) => a.price - b.price || b.id - a.id);
  } else if (sort === "gia-giam") {
    found.sort((a, b) => b.price - a.price || b.id - a.id);
  }
  return found;
}

/** The one of these tags that the filter means by `wanted`. */
export function findTag(tags: string[], wanted: string | undefined) {
  if (!wanted) return undefined;
  const key = tagKey(wanted);
  return tags.find((tag) => tagKey(tag) === key);
}

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

function parsePrice(value: string | undefined): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const price = Number(value);
  return Number.isSafeInteger(price) ? price : undefined;
}

/**
 * What a customer types in a price field: "26.000" and "26,000 ₫" are 26000.
 * Undefined: the field is empty. Null: it is not a price.
 */
export function parsePriceInput(text: string): number | undefined | null {
  if (!text.trim()) return undefined;
  return parsePrice(text.replace(/[.,\s₫]/g, "")) ?? null;
}

export function parseCatalogParams(
  sp: Record<string, string | string[] | undefined>,
): UrlFilter {
  const filter: UrlFilter = {};
  const tag = first(sp.tag)?.trim();
  if (tag) filter.tag = tag;
  if (first(sp["con-hang"]) === "1") filter.inStock = true;
  let min = parsePrice(first(sp.tu));
  let max = parsePrice(first(sp.den));
  if (min !== undefined && max !== undefined && min > max) {
    [min, max] = [max, min];
  }
  if (min !== undefined) filter.min = min;
  if (max !== undefined) filter.max = max;
  const sort = SORTS.find(({ value }) => value === first(sp["sap-xep"]));
  if (sort) filter.sort = sort.value;
  return filter;
}

/** The query of a filtered page, without the "?". */
export function toCatalogQuery(filter: UrlFilter): string {
  const query = new URLSearchParams();
  if (filter.tag) query.set("tag", filter.tag);
  if (filter.inStock) query.set("con-hang", "1");
  if (filter.min !== undefined) query.set("tu", String(filter.min));
  if (filter.max !== undefined) query.set("den", String(filter.max));
  if (filter.sort) query.set("sap-xep", filter.sort);
  return query.toString();
}

/** The filters that narrow the list. A sort order is not one. */
export function countFilters({ tag, inStock, min, max }: UrlFilter): number {
  return [tag, inStock, min !== undefined || max !== undefined].filter(Boolean)
    .length;
}

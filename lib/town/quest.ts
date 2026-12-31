import type { ProductCard } from "@/server/catalog/types";
import { hash } from "./day";
import { isSoldOut } from "./stock";

/** The products of the shop in the order of a day. New ones change it little. */
const ranked = (products: ProductCard[], day: string) =>
  products
    .map((product) => ({ product, rank: hash(`${day}:${product.id}`) }))
    .sort((a, b) => a.rank - b.rank || a.product.id - b.product.id)
    .map(({ product }) => product);

const inStock = (product: ProductCard) => !isSoldOut(product, {});

/** What the neighbour looks for on this day. */
export const questItem = (products: ProductCard[], day: string) =>
  ranked(products, day).find(inStock) ?? null;

/** The page can be a little older than the stock: the next ones count too. */
const SLACK = 3;

export function questAccepts(
  products: ProductCard[],
  day: string,
  slug: string,
): boolean {
  const order = ranked(products, day);
  const wanted = order.findIndex(inStock);
  const found = order.findIndex((product) => product.slug === slug);
  return wanted >= 0 && found >= 0 && found <= wanted + SLACK;
}

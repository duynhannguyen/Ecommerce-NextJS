import { MAX_QUANTITY } from "./pricing/quote";

export const LOW_STOCK = 5;

export type StockView = { level: "in" | "low" | "out"; label: string };

/** What a customer sees. A null stock is not tracked and can still be sold. */
export function stockView(stock: number | null): StockView {
  if (stock !== null && stock <= 0) return { level: "out", label: "Hết hàng" };
  if (stock !== null && stock <= LOW_STOCK) {
    return { level: "low", label: `Còn ${stock}` };
  }
  return { level: "in", label: "Còn hàng" };
}

/** How many more the customer can put in the cart. Unknown stock: no limit. */
export function maxToAdd(stock: number | null | undefined, inCart: number) {
  if (stock === null || stock === undefined) return MAX_QUANTITY;
  return Math.max(0, Math.min(MAX_QUANTITY, stock - inCart));
}

export const STOCK_FILTERS = [
  { value: "all", label: "Tất cả" },
  { value: "low", label: "Sắp hết" },
  { value: "out", label: "Hết hàng" },
  { value: "hidden", label: "Đang ẩn" },
] as const;

export type StockFilterValue = (typeof STOCK_FILTERS)[number]["value"];

export const parseStockFilter = (value: unknown): StockFilterValue =>
  STOCK_FILTERS.find((filter) => filter.value === value)?.value ?? "all";

/** A product matches if one of its variants does. */
export function matchesStockFilter(
  product: {
    hidden: boolean;
    variants: { stock: number | null; hidden: boolean }[];
  },
  filter: StockFilterValue
): boolean {
  if (filter === "all") return true;
  if (filter === "hidden") {
    return product.hidden || product.variants.some((v) => v.hidden);
  }
  return product.variants.some((v) => stockView(v.stock).level === filter);
}

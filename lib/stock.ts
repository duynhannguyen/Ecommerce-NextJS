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

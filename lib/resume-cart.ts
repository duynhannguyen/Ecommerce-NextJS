import { cleanLines } from "./client-store";
import type { CartLineInput } from "./pricing/quote";

/** How the cart relates to the items of an order. Line order does not matter. */
export function compareCart(
  cart: CartLineInput[],
  order: CartLineInput[]
): "empty" | "same" | "different" {
  if (cart.length === 0) return "empty";
  const wanted = new Map(
    cleanLines(order).map((line) => [line.variantId, line.quantity])
  );
  const lines = cleanLines(cart);
  const same =
    lines.length === wanted.size &&
    lines.every((line) => wanted.get(line.variantId) === line.quantity);
  return same ? "same" : "different";
}

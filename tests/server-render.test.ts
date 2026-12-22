import { expect, test, vi } from "vitest";

// The real actions open the database. Next.js replaces them on the client too.
vi.mock("@/server/actions/get-cart-quote", () => ({ getCartQuote: vi.fn() }));
vi.mock("@/server/actions/place-order", () => ({ placeOrder: vi.fn() }));

// Next.js also runs client components on the server, where there is no
// `document`: an import that needs one makes the whole page render in the
// browser only.
test.each([
  ["cart-items", () => import("@/components/cart/cart-items")],
  ["checkout-form", () => import("@/components/checkout/checkout-form")],
])("%s import được khi không có document", async (_name, load) => {
  expect(typeof document).toBe("undefined");
  await expect(load()).resolves.toHaveProperty("default");
});

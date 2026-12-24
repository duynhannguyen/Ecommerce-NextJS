import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MAX_QUANTITY, type CartLineInput } from "./pricing/quote";

/** The most lines that CartLinesSchema accepts. */
export const MAX_LINES = 50;

export type CartState = {
  lines: CartLineInput[];
  cartOpen: boolean;
  setCartOpen(value: boolean): void;
  /** A payment is running, so the cart must not change. Not saved. */
  paying: boolean;
  setPaying(value: boolean): void;
  add(variantId: number, quantity: number): void;
  /** 0 removes the line. */
  setQuantity(variantId: number, quantity: number): void;
  remove(variantId: number): void;
  /** Puts a removed line back. A line that is there again gets the quantity. */
  restore(line: CartLineInput, index: number): void;
  /** Counts the times the whole cart was replaced or cleared. Not saved. */
  resets: number;
  replace(lines: CartLineInput[]): void;
  clear(): void;
};

/** The server refuses the whole cart for one bad line, so drop those here. */
export function cleanLines(entries: unknown[]): CartLineInput[] {
  const quantities = new Map<number, number>();
  for (const entry of entries) {
    const { variantId, quantity } = (entry ?? {}) as Partial<CartLineInput>;
    if (!Number.isInteger(variantId) || !Number.isInteger(quantity)) continue;
    if (variantId! <= 0 || variantId! > 2147483647 || quantity! <= 0) continue;
    const total = (quantities.get(variantId!) ?? 0) + quantity!;
    quantities.set(variantId!, Math.min(total, MAX_QUANTITY));
  }
  return Array.from(quantities, ([variantId, quantity]) => ({
    variantId,
    quantity,
  })).slice(0, MAX_LINES);
}

/** Version 0 saved whole products with their prices, under `cart`. */
export function migrateCart(
  state: unknown,
  version: number
): { lines: CartLineInput[] } {
  const saved = (state ?? {}) as { lines?: unknown; cart?: unknown };
  const entries = version === 0 ? saved.cart : saved.lines;
  if (!Array.isArray(entries)) return { lines: [] };
  return {
    lines: cleanLines(
      version === 0 ? entries.map((item) => item?.variant) : entries
    ),
  };
}

/** A new variant would be one line too many. */
export const cartIsFull = (lines: CartLineInput[], variantId: number) =>
  lines.length >= MAX_LINES &&
  !lines.some((line) => line.variantId === variantId);

export const cartCount = (state: CartState) =>
  state.lines.reduce((sum, line) => sum + line.quantity, 0);

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      cartOpen: false,
      setCartOpen: (value) => set({ cartOpen: value }),
      paying: false,
      setPaying: (value) => set({ paying: value }),
      add: (variantId, quantity) =>
        set((state) => ({
          lines: cleanLines([...state.lines, { variantId, quantity }]),
        })),
      setQuantity: (variantId, quantity) =>
        set((state) => ({
          lines: cleanLines(
            state.lines.map((line) =>
              line.variantId === variantId ? { variantId, quantity } : line
            )
          ),
        })),
      remove: (variantId) =>
        set((state) => ({
          lines: state.lines.filter((line) => line.variantId !== variantId),
        })),
      restore: (line, index) =>
        set((state) => {
          const there = state.lines.some((l) => l.variantId === line.variantId);
          // A line at a place in a full cart would push the last one out.
          if (!there && cartIsFull(state.lines, line.variantId)) return {};
          const lines = [...state.lines];
          // cleanLines adds the two quantities of a line that is there again.
          lines.splice(there ? lines.length : Math.max(0, index), 0, line);
          return { lines: cleanLines(lines) };
        }),
      resets: 0,
      replace: (lines) =>
        set((state) => ({
          lines: cleanLines(lines),
          resets: state.resets + 1,
        })),
      clear: () => set((state) => ({ lines: [], resets: state.resets + 1 })),
    }),
    {
      name: "cart-storage",
      version: 1,
      partialize: ({ lines }) => ({ lines }),
      migrate: migrateCart,
    }
  )
);

import { beforeEach, describe, expect, test, vi } from "vitest";

const saved = vi.hoisted(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
  return items;
});

import { cartCount, migrateCart, useCartStore } from "@/lib/client-store";

const store = () => useCartStore.getState();
const stored = () => JSON.parse(saved.get("cart-storage")!);

beforeEach(() => {
  store().clear();
  store().setCartOpen(false);
});

test("giữ món trong giỏ cũ", () =>
  expect(
    migrateCart(
      {
        cart: [
          { id: 30, price: 26000, variant: { variantId: 59, quantity: 2 } },
        ],
        cartOpen: true,
      },
      0
    )
  ).toEqual({ lines: [{ variantId: 59, quantity: 2 }] }));

test.each([null, {}, { cart: "x" }, { cart: [{ variant: null }] }])(
  "dữ liệu hỏng %o thành giỏ rỗng",
  (state) => expect(migrateCart(state, 0)).toEqual({ lines: [] })
);

test("dữ liệu cũ sai số bị bỏ, trùng món thì cộng, trần 99", () => {
  const item = (variantId: unknown, quantity: unknown) => ({
    variant: { variantId, quantity },
  });
  expect(
    migrateCart(
      {
        cart: [
          item(1, 60),
          item(1, 60),
          item(2, 0),
          item(3, 1.5),
          item("4", 1),
          item(3_000_000_000, 1),
          null,
        ],
      },
      0
    )
  ).toEqual({ lines: [{ variantId: 1, quantity: 99 }] });
});

test("cartOpen không được lưu", () => {
  store().add(59, 2);
  store().setCartOpen(true);
  expect(stored()).toEqual({
    state: { lines: [{ variantId: 59, quantity: 2 }] },
    version: 1,
  });
});

test("cartCount cộng số lượng", () => {
  store().add(1, 2);
  store().add(2, 1);
  expect(cartCount(store())).toBe(3);
});

describe("thay đổi giỏ", () => {
  test("add cộng dồn và dừng ở 99", () => {
    store().add(1, 98);
    store().add(1, 5);
    expect(store().lines).toEqual([{ variantId: 1, quantity: 99 }]);
  });

  test("setQuantity: trần 99, 0 thì xóa, món lạ thì bỏ qua", () => {
    store().add(1, 2);
    store().setQuantity(1, 500);
    store().setQuantity(2, 3);
    expect(store().lines).toEqual([{ variantId: 1, quantity: 99 }]);
    store().setQuantity(1, 0);
    expect(store().lines).toEqual([]);
  });

  test("remove chỉ xóa đúng món", () => {
    store().add(1, 1);
    store().add(2, 1);
    store().remove(1);
    expect(store().lines).toEqual([{ variantId: 2, quantity: 1 }]);
  });

  test("không quá 50 món, vì server từ chối", () => {
    for (let id = 1; id <= 51; id++) store().add(id, 1);
    expect(store().lines).toHaveLength(50);
  });
});

test("replace thay cả giỏ và làm sạch dòng", () => {
  store().add(1, 1);
  store().replace([
    { variantId: 2, quantity: 1 },
    { variantId: 2, quantity: 200 },
    { variantId: 3, quantity: 0 },
  ]);

  expect(store().lines).toEqual([{ variantId: 2, quantity: 99 }]);
  expect(stored().state.lines).toEqual([{ variantId: 2, quantity: 99 }]);
});

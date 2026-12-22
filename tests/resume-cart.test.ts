import { expect, test } from "vitest";
import { compareCart } from "@/lib/resume-cart";

const a = { variantId: 1, quantity: 2 };
const b = { variantId: 2, quantity: 1 };

test("giỏ trống", () => expect(compareCart([], [a, b])).toBe("empty"));

test("cùng món, thứ tự khác vẫn là giống", () =>
  expect(compareCart([b, a], [a, b])).toBe("same"));

test("đơn có hai dòng cùng phân loại thì cộng lại", () =>
  expect(
    compareCart(
      [a],
      [
        { variantId: 1, quantity: 1 },
        { variantId: 1, quantity: 1 },
      ]
    )
  ).toBe("same"));

test.each([
  ["thiếu món", [a]],
  ["thừa món", [a, b, { variantId: 3, quantity: 1 }]],
  ["khác số lượng", [a, { variantId: 2, quantity: 2 }]],
  ["khác phân loại", [a, { variantId: 3, quantity: 1 }]],
])("%s là khác", (_, cart) =>
  expect(compareCart(cart, [a, b])).toBe("different")
);

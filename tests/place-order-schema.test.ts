import { describe, expect, test } from "vitest";
import { formatAddress, PlaceOrderSchema } from "@/types/place-order-schema";

const input = {
  lines: [{ variantId: 1, quantity: 2 }],
  couponCode: null,
  shipping: { name: " An ", phone: "090 000 0000", address: " 1 Lê Lợi " },
  expectedTotal: 17000,
};
const withShipping = (shipping: Partial<(typeof input)["shipping"]>) =>
  PlaceOrderSchema.safeParse({
    ...input,
    shipping: { ...input.shipping, ...shipping },
  });

describe("PlaceOrderSchema", () => {
  test("bỏ khoảng trắng thừa và trong số điện thoại", () =>
    expect(PlaceOrderSchema.parse(input).shipping).toEqual({
      name: "An",
      phone: "0900000000",
      address: "1 Lê Lợi",
    }));

  test("nhận số +84", () =>
    expect(withShipping({ phone: "+84 900 000 000" }).success).toBe(true));

  test.each(["", "090000000", "09000000000", "84900000000", "+1900000000", "09000000ab"])(
    "từ chối số %j",
    (phone) => expect(withShipping({ phone }).success).toBe(false)
  );

  test.each([
    { name: "  " },
    { name: "a".repeat(101) },
    { address: "" },
    { address: "a".repeat(301) },
  ])("từ chối %o", (shipping) =>
    expect(withShipping(shipping).success).toBe(false)
  );

  test.each([
    { lines: [] },
    { couponCode: "a".repeat(51) },
    { couponCode: undefined },
    { expectedTotal: -1 },
    { expectedTotal: 1.5 },
  ])("từ chối %o", (change) =>
    expect(PlaceOrderSchema.safeParse({ ...input, ...change }).success).toBe(
      false
    )
  );
});

test("địa chỉ bỏ phần trống", () =>
  expect(
    formatAddress({
      line1: "1 Lê Lợi",
      line2: null,
      city: " Quận 1 ",
      state: "Hồ Chí Minh",
      postal_code: "",
      country: "VN",
    })
  ).toBe("1 Lê Lợi, Quận 1, Hồ Chí Minh"));

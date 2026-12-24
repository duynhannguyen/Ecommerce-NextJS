import { describe, expect, test } from "vitest";
import { pickVariant } from "@/lib/variant-param";
import type { VariantView } from "@/server/catalog/types";

const variant = (id: number, stock: number | null): VariantView => ({
  id,
  label: `Loại ${id}`,
  color: "#000000",
  stock,
  images: [],
});

const variants = [variant(10, 0), variant(11, null), variant(12, 3)];

describe("pickVariant", () => {
  test("id của sản phẩm thì lấy đúng phân loại, kể cả đã hết hàng", () => {
    expect(pickVariant(variants, "12").id).toBe(12);
    expect(pickVariant(variants, "10").id).toBe(10);
  });

  test.each([null, "", "abc", "999", "-11", "11.0", "1e1", "2147483648"])(
    "%j → phân loại còn hàng đầu tiên",
    (raw) => expect(pickVariant(variants, raw).id).toBe(11),
  );

  test("hết hết thì lấy phần tử đầu", () => {
    expect(pickVariant([variant(1, 0), variant(2, 0)], null).id).toBe(1);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import NotFound from "@/app/not-found";
import BuyBox from "@/components/product/buy-box";
import ProductFacts from "@/components/product/product-facts";
import Stars from "@/components/reviews/stars";
import { openCoupons } from "@/lib/coupon-list";
import { lineName } from "@/lib/variant-label";
import type { ProductDetail } from "@/server/catalog/types";

vi.mock("@/server", () => ({
  get db(): never {
    throw new Error("not-found must not read the database");
  },
  get pageDb(): never {
    throw new Error("not-found must not read the database");
  },
}));

const buyBox = (stock: number | null) =>
  renderToStaticMarkup(
    createElement(BuyBox, {
      variantId: 1,
      variantIds: [1],
      initialStock: stock,
      name: "Bút",
      price: 26000,
      coupons: [],
    })
  );

test.each([
  [0, "Hết hàng"],
  [3, "Còn 3"],
  [null, "Còn hàng"],
])("HTML từ server đã ghi tình trạng (tồn %s)", (stock, label) => {
  expect(buyBox(stock)).toContain(`>${label}</p>`);
});

test("bảng thông tin không ghi tình trạng riêng", () => {
  const product = {
    category: null,
    variants: [{ label: "Đen", stock: 0 }],
  } as unknown as ProductDetail;
  const html = renderToStaticMarkup(createElement(ProductFacts, { product }));
  expect(html).not.toContain("Tình trạng");
});

test("mã đã hết hạn bị ẩn khi trình duyệt biết giờ", () => {
  const coupons = [
    { code: "CU", expiresAt: "2026-12-01T00:00:00.000Z" },
    { code: "MOI", expiresAt: "2027-01-01T00:00:00.000Z" },
    { code: "MAI", expiresAt: null },
  ];
  const codes = (now: number | null) =>
    openCoupons(coupons, now).map(({ code }) => code);
  expect(codes(null)).toEqual(["CU", "MOI", "MAI"]);
  expect(codes(Date.parse("2026-12-23T00:00:00Z"))).toEqual(["MOI", "MAI"]);
});

test.each([
  ["Bút", "Đen", false, "Bút - Đen"],
  ["Bút", "Bút", false, "Bút"],
  ["Bút", "Bút 851721 Đen", true, "Bút"],
])("tên trong giỏ: %s, %s", (title, variantName, soleVariant, name) => {
  expect(lineName({ title, variantName, soleVariant })).toBe(name);
});

test("sao có chữ cho trình đọc màn hình, biểu tượng bị ẩn", () => {
  const html = renderToStaticMarkup(createElement(Stars, { rating: 4.5 }));
  expect(html).toContain('<span class="sr-only">4,5 trên 5 sao</span>');
  expect(html.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(5);
});

test("trang 404 chỉ dẫn về trang chủ và trang tìm kiếm", async () => {
  const html = renderToStaticMarkup(await NotFound());
  const links = Array.from(html.matchAll(/href="([^"]*)"/g), (m) => m[1]);
  expect(links).toEqual(["/", "/tim-kiem"]);
});

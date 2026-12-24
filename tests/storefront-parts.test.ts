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

const newest = vi.hoisted(() => vi.fn());
vi.mock("@/server/catalog/nav", () => ({ getNewestProducts: newest }));
// The search box reads the router, which only a page of Next.js has.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/khong-co",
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

const linksOf = (html: string) =>
  Array.from(html.matchAll(/href="([^"]*)"/g), (m) => m[1]);

test("trang 404 có ô tìm kiếm và các món mới", async () => {
  newest.mockResolvedValue([
    {
      id: 1,
      slug: "but-moi",
      title: "Bút mới",
      price: 26000,
      category: null,
      variants: [
        { id: 1, label: "Đen", color: "black", stock: 1, images: [] },
      ],
      tags: [],
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ]);
  const html = renderToStaticMarkup(await NotFound());
  expect(html).toContain("Trang này đã bị gấp mất rồi");
  expect(html.match(/<h1/g)).toHaveLength(1);
  expect(html).toContain('action="/tim-kiem"');
  expect(linksOf(html)).toContain("/san-pham/but-moi");
  expect(linksOf(html)).toContain("/");
});

test("không đọc được sản phẩm thì trang 404 vẫn hiện", async () => {
  newest.mockResolvedValue([]);
  const html = renderToStaticMarkup(await NotFound());
  expect(html).toContain("Trang này đã bị gấp mất rồi");
  expect(html).not.toContain("Món mới");
});

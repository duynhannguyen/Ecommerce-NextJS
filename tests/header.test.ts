import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import {
  category,
  Product,
  productVariants,
  variantsImages,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";

const nav = vi.hoisted(() => ({
  db: {} as unknown,
  path: "/categories/so",
  query: "",
}));
vi.mock("@/server", () => ({
  get headerDb() {
    return nav.db;
  },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(nav.query),
}));

import CartDrawer from "@/components/cart/cart-drawer";
import CategoryNav from "@/components/layout/category-nav";
import Footer from "@/components/layout/footer";
import HeaderSearch from "@/components/layout/header-search";
import { getNavCategories } from "@/server/catalog/nav";

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
  t = await createTestDb();
  await t.db.insert(category).values([
    { id: 1, name: "Bút", slug: "but", order: 1, color: "sky" as const },
    { id: 2, name: "Sổ", slug: "so", order: 0, color: "sky" as const },
    { id: 3, name: "Trống", slug: "trong", order: 2, color: "sky" as const },
    { id: 4, name: "Chỉ có món ẩn", slug: "an", order: 3, color: "sky" as const },
    { id: 5, name: "Chưa có ảnh", slug: "khong-anh", order: 4, color: "sky" as const },
  ]);
  const product = (id: number, categoryId: number, hidden = false) => ({
    id,
    categoryId,
    hidden,
    slug: `p${id}`,
    title: `P${id}`,
    description: "",
    price: 1000,
  });
  await t.db
    .insert(Product)
    .values([
      product(1, 1),
      product(2, 2),
      product(3, 4, true),
      product(4, 5),
    ]);
  const variants = await t.db
    .insert(productVariants)
    .values(
      [1, 2, 3, 4].map((productId) => ({
        productId,
        productType: "A",
        color: "#000000",
      })),
    )
    .returning();
  await t.db.insert(variantsImages).values(
    variants.slice(0, 3).map(({ id }) => ({
      variantId: id,
      url: "https://x/a.png",
      name: "a",
      size: 1,
      order: 0,
    })),
  );
});
afterAll(() => t.close());

describe("danh mục trên header", () => {
  test("chỉ danh mục có món đang bán, theo thứ tự của shop", async () => {
    nav.db = t.db;
    expect(await getNavCategories()).toEqual([
      { name: "Sổ", slug: "so" },
      { name: "Bút", slug: "but" },
    ]);
  });

  test("database lỗi thì không có danh mục, không ném lỗi", async () => {
    nav.db = {
      select: () => {
        throw new Error("down");
      },
    };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await getNavCategories()).toEqual([]);
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  test("trang đang xem có aria-current; không có danh mục thì không có nav", () => {
    const categories = [
      { name: "Sổ", slug: "so" },
      { name: "Bút", slug: "but" },
    ];
    const html = renderToStaticMarkup(
      createElement(CategoryNav, { categories }),
    );
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    // The way into the 3D town, after the categories.
    expect(html.indexOf('href="/town"')).toBeGreaterThan(html.indexOf("Bút"));
    expect(html).toContain("Dạo phố 3D");
    expect(
      renderToStaticMarkup(createElement(CategoryNav, { categories: [] })),
    ).toBe("");
  });
});

test.each([
  ["/search", "q=maped&q=rosie", "maped"],
  ["/", "q=maped", ""],
])("ô tìm kiếm ở %s có từ khóa của trang tìm kiếm", (path, query, value) => {
  Object.assign(nav, { path, query });
  const html = renderToStaticMarkup(createElement(HeaderSearch));
  Object.assign(nav, { path: "/categories/so", query: "" });
  expect(html).toContain('action="/search"');
  expect(html).toContain(`value="${value}"`);
});

test("footer không hiện trang chưa có nội dung", async () => {
  nav.db = t.db;
  const html = renderToStaticMarkup(await Footer());
  expect(html).toContain('href="/categories/so"');
  expect(html).not.toMatch(/Giao hàng|Đổi trả|Liên hệ|Hỗ trợ/);
});

test("HTML từ server của nút giỏ: chưa đọc giỏ thì không hiện số", () => {
  const html = renderToStaticMarkup(createElement(CartDrawer));
  expect(html).toContain("data-cart-target");
  expect(html).toContain('aria-label="Giỏ hàng"');
  expect(html).toContain("invisible");
});

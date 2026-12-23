import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { GET } from "@/app/api/tim-kiem/route";
import SearchPage, { metadata } from "@/app/tim-kiem/page";
import ProductGrid from "@/components/catalog/product-grid";
import SearchBox from "@/components/catalog/search-box";
import { CATEGORIES, PRODUCT_FACTS } from "@/scripts/catalog-seed-data";
import {
  searchProducts,
  searchWithMatch,
} from "@/server/catalog/search";
import {
  category,
  Product,
  productVariants,
  variantsImages,
  variantsTags,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { propsOf } from "./helpers/props";
import { CATALOG_PRODUCTS, CATALOG_VARIANTS, seedCatalogShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  t = await createTestDb();
  holder.db = t.db;
  await seedCatalogShop(t.db);
  for (const [index, { name, slug, color, productIds }] of Array.from(
    CATEGORIES.entries(),
  )) {
    const [{ id }] = await t.db
      .insert(category)
      .values({ name, slug, color, order: index })
      .returning();
    for (const productId of productIds) {
      await t.db
        .update(Product)
        .set({ categoryId: id })
        .where(eq(Product.id, productId));
    }
  }
  for (const [id] of CATALOG_PRODUCTS) {
    await t.db
      .update(Product)
      .set({ slug: `mon-${id}`, ...PRODUCT_FACTS[id] })
      .where(eq(Product.id, id));
  }
  await t.db.insert(variantsImages).values(
    CATALOG_VARIANTS.map(([variantId]) => ({
      variantId,
      url: `https://utfs.io/f/${variantId}`,
      name: "a",
      size: 1,
      order: 0,
    })),
  );
  // A tag that only the eraser-less ruler has, and one that names another product.
  await t.db.insert(variantsTags).values([
    { variantId: 67, tag: "thủ công" },
    { variantId: 72, tag: "capybara" },
  ]);
}, 60_000);
afterAll(() => t.close());

const titles = async (query: string) =>
  (await searchProducts(t.db, query)).map(({ title }) => title);

describe("searchProducts", () => {
  test.each([
    ["so capybara", "Sổ Lò Xo Capybara"],
    ["SỔ LÒ XO", "Sổ Lò Xo"],
    ["rosie", "Tuổi Trẻ"],
    ["maped", "Bút Chì"],
    ["muc tim", "Bút Máy Chipy"],
    ["capybra", "Sổ Lò Xo Capybara"],
    ["capibara", "Sổ Lò Xo Capybara"],
    ["murphi", "Định Luật Murphy"],
    ["murphy ?", "Định Luật Murphy"],
    ["- maped !", "Bút Chì"],
    ["thu cong", "Kéo"],
    ["dinh luat", "Định Luật Murphy"],
    ["đinh luật", "Định Luật Murphy"],
    ["dan ong sao hoa", "Đàn Ông Sao Hỏa"],
    ["sổ capybara".normalize("NFD"), "Sổ Lò Xo Capybara"],
  ])("tìm %s", async (query, start) => {
    expect((await titles(query))[0]?.startsWith(start)).toBe(true);
  });

  test.each(["", "   ", "%", "_", "\\", "％", "\u0000", "? - !", "zzqx", "zzzz không có"])(
    "tìm %j không trả gì",
    async (query) => {
      expect(await titles(query)).toEqual([]);
    },
  );

  test("cho biết kết quả khớp đúng hay chỉ gần đúng", async () => {
    expect((await searchWithMatch(t.db, "maped")).exact).toBe(true);
    const close = await searchWithMatch(t.db, "murphi");
    expect(close.exact).toBe(false);
    expect(close.products).toHaveLength(1);
  });

  test("từ lặp lại chỉ tính một lần", async () => {
    expect(await titles("maped MAPED maped")).toHaveLength(1);
  });

  test("mọi từ đều phải khớp", async () => {
    expect(await titles("rosie capybara")).toEqual([]);
  });

  test("dấu nháy, ký tự lạ và chuỗi dài không lỗi", async () => {
    await titles("a'b\"c");
    await titles("'; drop table product; --");
    await titles("a".repeat(500));
    await titles("😀".repeat(100));
    expect(await titles("maped")).toHaveLength(1);
  });

  test("khớp tên đứng trước khớp tag", async () => {
    const found = await titles("capybara");
    expect(found).toHaveLength(2);
    expect(found[0].startsWith("Sổ Lò Xo Capybara")).toBe(true);
    // Newer than the notebook, so only the rank puts it second.
    expect(found[1].startsWith("Bút Chì")).toBe(true);
  });

  test("khớp tác giả đứng trước khớp phần còn lại", async () => {
    await t.db.insert(variantsTags).values({ variantId: 76, tag: "rosie" });
    const found = await titles("rosie");
    expect(found.map((title) => title.slice(0, 7))).toEqual([
      "Tuổi Tr",
      "Đàn Ông",
    ]);
    await t.db.delete(variantsTags).where(eq(variantsTags.tag, "rosie"));
  });

  test("giới hạn số kết quả", async () => {
    expect(await searchProducts(t.db, "sổ", 1)).toHaveLength(1);
  });

  test("sản phẩm ẩn, chưa có slug hoặc ảnh không có mặt", async () => {
    const hide = (values: { hidden?: boolean; slug?: string | null }) =>
      t.db.update(Product).set(values).where(eq(Product.id, 33));
    await hide({ hidden: true });
    expect(await titles("maped")).toEqual([]);
    await hide({ hidden: false, slug: null });
    expect(await titles("maped")).toEqual([]);
    await hide({ slug: "mon-33" });
    await t.db.delete(variantsImages).where(eq(variantsImages.variantId, 72));
    await t.db.delete(variantsImages).where(eq(variantsImages.variantId, 73));
    expect(await titles("maped")).toEqual([]);
    await t.db.insert(variantsImages).values(
      [72, 73].map((variantId) => ({
        variantId,
        url: `https://utfs.io/f/${variantId}`,
        name: "a",
        size: 1,
        order: 0,
      })),
    );
    expect(await titles("maped")).toHaveLength(1);
  });

  test("tên và tag của phân loại ẩn không khớp", async () => {
    const set = (hidden: boolean) =>
      t.db
        .update(productVariants)
        .set({ hidden })
        .where(eq(productVariants.id, 54));
    await set(true);
    expect(await titles("muc tim")).toEqual([]);
    await set(false);
  });
});

const ask = (query: string) =>
  GET(
    new NextRequest(
      `http://localhost/api/tim-kiem?q=${encodeURIComponent(query)}`,
    ),
  );

describe("GET /api/tim-kiem", () => {
  test("trả tối đa 6 món, chỉ những gì hộp tìm kiếm hiện", async () => {
    const response = await ask("o");
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=60");
    const { items } = await response.json();
    expect(items).toHaveLength(6);
    expect(Object.keys(items[0]).sort()).toEqual([
      "image",
      "price",
      "slug",
      "title",
    ]);
    expect(items[0].image).toMatch(/^https:\/\/utfs\.io\//);
  });

  test("từ khóa trống không đọc database", async () => {
    // Any use of this database throws.
    holder.db = null;
    const response = await ask("   ");
    holder.db = t.db;
    expect(await response.json()).toEqual({ items: [] });
  });

  test("chỉ dùng 80 ký tự đầu", async () => {
    const { items } = await (await ask(`maped${" ".repeat(75)}zzzz`)).json();
    expect(items).toHaveLength(1);
  });

  test("lỗi database trả 500, không kể chi tiết", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    holder.db = {
      execute: async () => {
        throw new Error("postgresql://secret");
      },
      query: {
        Product: {
          findMany: async () => {
            throw new Error("postgresql://secret");
          },
        },
      },
    };
    const response = await ask("maped");
    holder.db = t.db;
    expect(response.status).toBe(500);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      error: "Chưa tìm được. Bạn thử lại nhé.",
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
    log.mockRestore();
  });
});

describe("/tim-kiem", () => {
  const page = (q?: string | string[]) => SearchPage({ searchParams: { q } });
  const text = (node: unknown): string =>
    JSON.stringify(node, (key, value) => (key === "_owner" ? null : value));

  test("không cho lập chỉ mục", () => {
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  test("hiện kết quả và giữ từ khóa trong ô", async () => {
    const tree = await page(["maped", "rosie"]);
    expect(propsOf(tree, SearchBox).defaultValue).toBe("maped");
    expect(propsOf(tree, ProductGrid).products).toHaveLength(1);
  });

  test("kết quả gần đúng thì tiêu đề nói rõ", async () => {
    expect(text(await page("murphi"))).toContain(
      'Không có kết quả đúng cho \\"murphi\\". Có thể bạn tìm:',
    );
    expect(text(await page("maped"))).toContain("Kết quả cho");
  });

  test("không có kết quả thì gợi ý danh mục và 4 món mới", async () => {
    const tree = await page("<b>qqqq</b>");
    expect(text(tree)).toContain("Không tìm thấy");
    expect(text(tree)).toContain("<b>qqqq</b>");
    expect(propsOf(tree, ProductGrid).products).toHaveLength(4);
  });
});

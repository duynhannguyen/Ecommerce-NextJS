import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  findSlugByVariant,
  getProductBySlug,
  getRelatedProducts,
  listCategories,
  listProducts,
  listTags,
} from "@/server/catalog/queries";
import {
  category,
  discountCode,
  discountCodeProduct,
  Product,
  productVariants,
  reviews,
  users,
  variantsImages,
  variantsTags,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";

let t: Awaited<ReturnType<typeof createTestDb>>;

const day = (n: number) => new Date(Date.UTC(2026, 0, n));

/**
 * Visible: 1 (notebook), 2 (pen, sold out), 3 (book, no category), 7 (ruler).
 * Not visible: 4 hidden, 5 no slug, 6 no image, 8 only hidden variants,
 * 9 no variant.
 */
async function seed() {
  await t.db.insert(users).values({
    id: "u1",
    name: "Lan",
    email: "lan@example.com",
    password: "secret-hash",
  });
  await t.db.insert(category).values([
    { id: 1, name: "Sổ", slug: "so", color: "mint", order: 2 },
    {
      id: 2,
      name: "Bút",
      slug: "but",
      color: "sky",
      order: 1,
      description: "Bút viết",
    },
    { id: 3, name: "Trống", slug: "trong", color: "pink", order: 3 },
  ]);
  const product = (
    id: number,
    values: Partial<typeof Product.$inferInsert> = {},
  ) => ({
    id,
    title: `Món ${id}`,
    description: "<p>Mô tả</p>",
    price: 10000,
    slug: `mon-${id}`,
    categoryId: 1,
    created: day(id),
    updated: day(id),
    ...values,
  });
  await t.db.insert(Product).values([
    product(1, {
      title: "Sổ Lò Xo Chic Kit B5",
      description: "<p>A&amp;B</p><p>C</p>",
      price: 26000,
      author: "Tác giả",
      publisher: "Nhà xuất bản",
      brand: "Chic",
      gtin: "8935001800019",
    }),
    product(2, { price: 8500, categoryId: 2 }),
    product(3, { price: 90000, categoryId: null }),
    product(4, { hidden: true }),
    product(5, { slug: null }),
    product(6),
    product(7, { price: 26000 }),
    product(8),
    product(9),
  ]);

  const variant = (
    id: number,
    productId: number,
    values: Partial<typeof productVariants.$inferInsert> = {},
  ) => ({
    id,
    productId,
    productType: `Loại ${id}`,
    color: "#000000",
    stock: 5,
    ...values,
  });
  await t.db.insert(productVariants).values([
    variant(10, 1, { label: "  " , productType: "Màu Trắng", stock: 0 }),
    variant(11, 1, {
      productType: "Sổ Lò Xo - Màu Hồng",
      label: "Màu Hồng",
      color: "#ff00ff",
      stock: null,
    }),
    variant(12, 1, { hidden: true }),
    variant(20, 2, { stock: 0 }),
    variant(21, 2, { stock: 0 }),
    variant(30, 3),
    variant(40, 4),
    variant(50, 5),
    variant(60, 6),
    variant(70, 7),
    variant(80, 8, { hidden: true }),
  ]);

  const image = (variantId: number, url: string, order = 0) => ({
    variantId,
    url,
    order,
    size: 1,
    name: url,
  });
  // Variant 10 has no image: the card takes its image from variant 11.
  await t.db
    .insert(variantsImages)
    .values([
      image(11, "hong-2", 2),
      image(11, "hong-1", 1),
      image(12, "an"),
      image(20, "but"),
      image(30, "sach"),
      image(40, "an-4"),
      image(50, "khong-slug"),
      image(70, "thuoc"),
      image(80, "an-8"),
    ]);

  const tag = (variantId: number, value: string) => ({ variantId, tag: value });
  await t.db
    .insert(variantsTags)
    .values([
      tag(10, "Kẻ ngang"),
      tag(11, "kẻ ngang"),
      tag(11, "B5"),
      tag(12, "tag ẩn"),
      tag(20, "mực"),
      tag(40, "tag của món ẩn"),
      tag(70, "Đo"),
    ]);
}

beforeAll(async () => {
  t = await createTestDb();
  await seed();
});
afterAll(() => t.close());

const ids = (products: { id: number }[]) => products.map(({ id }) => id);

describe("listProducts", () => {
  test("mỗi sản phẩm một thẻ, mới nhất trước, bỏ món không bán", async () => {
    expect(ids(await listProducts(t.db))).toEqual([7, 3, 2, 1]);
  });

  test("thẻ chỉ có phân loại đang hiện và ảnh đầu tiên", async () => {
    const card = (await listProducts(t.db)).find(({ id }) => id === 1);
    expect(card).toEqual({
      id: 1,
      slug: "mon-1",
      title: "Sổ Lò Xo Chic Kit B5",
      price: 26000,
      category: { id: 1, name: "Sổ", slug: "so", color: "mint" },
      createdAt: day(1).toISOString(),
      offers: [],
      asOf: expect.any(String),
      tags: ["B5", "Kẻ ngang"],
      variants: [
        {
          id: 10,
          label: "Màu Trắng",
          color: "#000000",
          stock: 0,
          images: [],
        },
        {
          id: 11,
          label: "Màu Hồng",
          color: "#ff00ff",
          stock: null,
          images: [{ url: "hong-1", alt: "Sổ Lò Xo Chic Kit B5, Màu Hồng" }],
        },
      ],
    });
  });

  test("sản phẩm không có danh mục vẫn bán", async () => {
    const card = (await listProducts(t.db)).find(({ id }) => id === 3);
    expect(card?.category).toBeNull();
  });

  test("inStock giữ tồn chưa theo dõi, bỏ món hết mọi phân loại", async () => {
    expect(ids(await listProducts(t.db, { inStock: true }))).toEqual([7, 3, 1]);
  });

  test("sắp theo giá, bằng giá thì id lớn trước", async () => {
    expect(ids(await listProducts(t.db, { sort: "price-asc" }))).toEqual([
      2, 7, 1, 3,
    ]);
    expect(ids(await listProducts(t.db, { sort: "price-desc" }))).toEqual([
      3, 7, 1, 2,
    ]);
  });

  test("lọc theo danh mục, tag và khoảng giá", async () => {
    expect(ids(await listProducts(t.db, { categorySlug: "so" }))).toEqual([
      7, 1,
    ]);
    expect(ids(await listProducts(t.db, { categorySlug: "khac" }))).toEqual([]);
    expect(ids(await listProducts(t.db, { tag: "KẺ NGANG" }))).toEqual([1]);
    expect(ids(await listProducts(t.db, { tag: "tag ẩn" }))).toEqual([]);
    expect(
      ids(await listProducts(t.db, { min: 8500, max: 26000 })),
    ).toEqual([7, 2, 1]);
  });

  test("limit áp dụng sau bộ lọc", async () => {
    expect(ids(await listProducts(t.db, { categorySlug: "so" }, 1))).toEqual([
      7,
    ]);
    expect(ids(await listProducts(t.db, { max: 9000 }, 1))).toEqual([2]);
  });
});

describe("getProductBySlug", () => {
  test("không trả món không bán hoặc slug lạ", async () => {
    for (const slug of ["mon-4", "mon-6", "mon-8", "mon-9", "khong-co"]) {
      expect(await getProductBySlug(t.db, slug)).toBeNull();
    }
  });

  test("đủ thông tin, mọi ảnh theo thứ tự, chưa có đánh giá", async () => {
    const product = await getProductBySlug(t.db, "mon-1");
    expect(product).toMatchObject({
      id: 1,
      descriptionHtml: "<p>A&amp;B</p><p>C</p>",
      descriptionText: "A&B C",
      author: "Tác giả",
      publisher: "Nhà xuất bản",
      brand: "Chic",
      gtin: "8935001800019",
      tags: ["B5", "Kẻ ngang"],
      reviews: [],
      rating: null,
      coupons: [],
      updatedAt: day(1).toISOString(),
    });
    expect(product?.variants.map(({ id }) => id)).toEqual([10, 11]);
    expect(product?.variants[1].images.map(({ url }) => url)).toEqual([
      "hong-1",
      "hong-2",
    ]);
  });

  test("đánh giá không lộ email, userId; trung bình một chữ số", async () => {
    await t.db.insert(reviews).values(
      [5, 4, 4].map((rating, index) => ({
        id: index + 1,
        productId: 2,
        userId: "u1",
        rating,
        comments: `Bình luận ${index + 1}`,
        created: day(index + 1),
      })),
    );
    const product = await getProductBySlug(t.db, "mon-2");

    expect(product?.rating).toEqual({ average: 4.3, count: 3 });
    expect(product?.reviews[0]).toEqual({
      id: 3,
      name: "Lan",
      image: null,
      rating: 4,
      comment: "Bình luận 3",
      createdAt: day(3).toISOString(),
    });
    const json = JSON.stringify(product);
    for (const secret of ["lan@example.com", "secret-hash", '"u1"', "userId"]) {
      expect(json).not.toContain(secret);
    }
  });

  test("chỉ mã dùng được, cho mọi món hoặc cho món này", async () => {
    const code = (
      id: string,
      values: Partial<typeof discountCode.$inferInsert> = {},
    ) => ({
      id,
      code: id,
      discountAmount: 10,
      discountType: "Percented" as const,
      allProducts: true,
      createdAt: day(1),
      ...values,
    });
    await t.db.insert(discountCode).values([
      code("MOI-MON", { expiresAt: new Date("2099-01-01T00:00:00Z") }),
      code("RIENG", {
        discountType: "Fixed",
        discountAmount: 20000,
        allProducts: false,
        createdAt: day(2),
      }),
      code("MON-KHAC", { allProducts: false }),
      code("HET-HAN", { expiresAt: new Date("2020-01-01") }),
      code("HET-LUOT", { limit: 2, uses: 2 }),
      code("DA-TAT", { isActive: false }),
    ]);
    await t.db.insert(discountCodeProduct).values([
      { discountCodeId: "RIENG", productId: 1 },
      { discountCodeId: "MON-KHAC", productId: 2 },
    ]);

    expect((await getProductBySlug(t.db, "mon-1"))?.coupons).toEqual([
      {
        code: "MOI-MON",
        label: "Giảm 10%",
        expiresAt: "2099-01-01T00:00:00.000Z",
      },
      { code: "RIENG", label: "Giảm 20.000\u00a0₫", expiresAt: null },
    ]);
  });
});

test("getRelatedProducts: cùng danh mục, không có chính nó", async () => {
  const product = (await getProductBySlug(t.db, "mon-1"))!;
  expect(ids(await getRelatedProducts(t.db, product))).toEqual([7]);
  expect(await getRelatedProducts(t.db, product, 0)).toEqual([]);

  const noCategory = (await getProductBySlug(t.db, "mon-3"))!;
  expect(await getRelatedProducts(t.db, noCategory)).toEqual([]);
});

test("listCategories: theo thứ tự, đếm món đang bán", async () => {
  expect(await listCategories(t.db)).toEqual([
    {
      id: 2,
      name: "Bút",
      slug: "but",
      color: "sky",
      description: "Bút viết",
      image: null,
      productCount: 1,
    },
    expect.objectContaining({ slug: "so", productCount: 2 }),
    expect.objectContaining({ slug: "trong", productCount: 0 }),
  ]);
});

test("listTags: tag của món đang bán, không trùng", async () => {
  expect(await listTags(t.db, "so")).toEqual(["B5", "Đo", "Kẻ ngang"]);
  expect(await listTags(t.db, "trong")).toEqual([]);
});

test("findSlugByVariant: chỉ sản phẩm đang bán", async () => {
  expect(await findSlugByVariant(t.db, 11)).toEqual({ slug: "mon-1" });
  // A hidden variant of a product on sale: the old link still finds it.
  expect(await findSlugByVariant(t.db, 12)).toEqual({ slug: "mon-1" });
  for (const id of [40, 50, 60, 80, 999, -1, 1.5, NaN, 2 ** 40]) {
    expect(await findSlugByVariant(t.db, id)).toBeNull();
  }
});

test("món đổi sang ẩn thì biến mất", async () => {
  await t.db.update(Product).set({ hidden: true }).where(eq(Product.id, 7));
  expect(await getProductBySlug(t.db, "mon-7")).toBeNull();
  expect(await findSlugByVariant(t.db, 70)).toBeNull();
});

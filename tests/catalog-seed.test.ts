import { asc, eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  CATEGORIES,
  PRODUCT_FACTS,
  suggestLabel,
} from "@/scripts/catalog-seed-data";
import { readSeedConfig, seedCatalog } from "@/scripts/lib/seed-catalog";
import {
  Product,
  category,
  productVariants,
  variantsTags,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedCatalogShop } from "./helpers/seed";

describe("suggestLabel", () => {
  test.each([
    [
      "Sổ Lò Xo Chic Kit B5 - Kẻ Ngang - 80 Trang 70gsm",
      "Sổ Lò Xo Chic Kit B5 - Foldermate 42719 - Màu Hồng",
      "Màu Hồng",
    ],
    [
      "Bút Máy Chipy - Thiên Long FTC-020",
      "Bút Máy Chipy - Thiên Long FTC-020 - Thân Hồng - Mực Xanh",
      "Thân Hồng - Mực Xanh",
    ],
    ["Bút Chì Gỗ HB Maped", "Bút Chì Gỗ HB Maped 851721 Đen - Cam", "Đen - Cam"],
    ["Định Luật Murphy", "Định Luật Murphy ( Tái bản 2024 )", "Tái bản 2024"],
    ["Hộp 6 Ống Mực Bút Máy Chipy", "Thiên Long FPIC-020 - Mực Xanh", "Mực Xanh"],
    [
      "Sổ Lò Xo Capybara - Không Kẻ 154 Trang - WanLongDa ZZ-265",
      "Sổ Lò Xo Capybara - Mẫu 3 ",
      "Mẫu 3",
    ],
    // Nothing to shorten: never an empty label.
    ["Kéo", "  Kéo ", "Kéo"],
    ["Kéo", "Kéo - ", "Kéo -"],
    ["Sổ", "Sổtay xanh", "Sổtay xanh"],
  ])("%s | %s", (title, type, label) => {
    expect(suggestLabel(title, type)).toBe(label);
  });
});

test("dữ liệu chỉ có những gì đã biết", () => {
  expect(CATEGORIES.map((c) => [c.slug, c.color, c.productIds])).toEqual([
    ["sach", "yellow", [25, 26, 27, 34, 35, 36]],
    ["so-tay", "pink", [30, 31]],
    ["but-viet", "mint", [28, 29, 33]],
    ["dung-cu-hoc-tap", "sky", [32]],
  ]);
  expect(PRODUCT_FACTS).toEqual({
    25: { author: "Vãn Tình" },
    26: { author: "Roxie Nafousi" },
    28: { brand: "Thiên Long" },
    29: { brand: "Thiên Long" },
    30: { brand: "Foldermate" },
    31: { brand: "WanLongDa" },
    32: { brand: "Deli" },
    33: { brand: "Maped" },
    34: { author: "Rosie Nguyễn", publisher: "NXB Hội Nhà Văn" },
    35: { author: "Sasaki Fumio", publisher: "NXB Lao Động" },
    36: { author: "John Gray", publisher: "Hồng Đức" },
  });
});

describe("seedCatalog", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let lines: string[];

  beforeEach(async () => {
    t = await createTestDb();
    await seedCatalogShop(t.db);
    await t.db.insert(variantsTags).values(
      [
        [49, "\tVãn Tình"],
        [49, "kĩ  năng"],
        [49, "Kĩ Năng"],
        [49, "ki nang"],
        [49, "  "],
        [50, "tieu thuyet"],
        [50, "tiểu thuyết"],
        [50, "má"],
        [50, "mã"],
        [54, "bút "],
        [54, "văn phòng phẩm"],
        [55, "bút"],
        [55, "Tâm lí".normalize("NFD")],
      ].map(([variantId, tag]) => ({
        variantId: variantId as number,
        tag: tag as string,
      })),
    );
    lines = [];
  });
  afterEach(() => t.close());

  const run = (apply: boolean) =>
    seedCatalog({ db: t.db, print: (line) => lines.push(line) }, { apply });
  const products = () => t.db.select().from(Product).orderBy(asc(Product.id));
  const product = async (id: number) =>
    (await products()).find((row) => row.id === id)!;
  const variants = () =>
    t.db.select().from(productVariants).orderBy(asc(productVariants.id));
  const tags = async () =>
    (
      await t.db.select().from(variantsTags).orderBy(asc(variantsTags.id))
    ).map((row) => [row.variantId, row.tag]);
  const snapshot = async () => ({
    categories: await t.db.select().from(category).orderBy(asc(category.id)),
    products: await products(),
    variants: await variants(),
    tags: await tags(),
  });
  const output = () => lines.join("\n");

  test("xem trước in hai bảng và không ghi gì", async () => {
    const before = await snapshot();

    const result = await run(false);

    expect(result.changed).toBe(0);
    expect(result.planned).toBeGreaterThan(0);
    expect(await snapshot()).toEqual(before);
    expect(lines).toContain(
      "id | sản phẩm | slug | danh mục | tác giả | NXB | thương hiệu",
    );
    expect(lines).toContain(
      "34 | Tuổi Trẻ Đáng Giá Bao Nhiêu | tuoi-tre-dang-gia-bao-nhieu | Sách | Rosie Nguyễn | NXB Hội Nhà Văn | -",
    );
    expect(lines).toContain("id | tên cũ | label");
    expect(lines).toContain(
      "59 | Sổ Lò Xo Chic Kit B5 - Foldermate 42719 - Màu Hồng | Màu Hồng",
    );
    expect(output()).toContain("Trương Văn Thành");
    expect(lines.at(-1)).toContain("Chưa ghi gì");
  });

  test("--apply điền dữ liệu, lần hai 0 thay đổi", async () => {
    const first = await run(true);
    expect(first.changed).toBe(first.planned);

    const after = await snapshot();
    expect(after.categories.map((c) => [c.slug, c.order])).toEqual([
      ["sach", 0],
      ["so-tay", 1],
      ["but-viet", 2],
      ["dung-cu-hoc-tap", 3],
    ]);
    const bySlug = new Map(after.categories.map((c) => [c.id, c.slug]));
    expect(after.products.every((p) => p.slug && p.categoryId)).toBe(true);
    expect(new Set(after.products.map((p) => p.slug)).size).toBe(12);
    expect(bySlug.get((await product(32)).categoryId!)).toBe("dung-cu-hoc-tap");
    expect(await product(36)).toMatchObject({
      author: "John Gray",
      publisher: "Hồng Đức",
      brand: null,
      gtin: null,
    });
    expect((await product(27)).author).toBeNull();
    expect(after.variants.map((v) => [v.id, v.label])).toEqual([
      [49, "Tái bản 2021"],
      [50, "Tái bản 2023"],
      [52, "Tái bản 2024"],
      [54, "Thân Hồng - Mực Tím"],
      [55, "Thân Hồng - Mực Xanh"],
      [56, "Mực Đen"],
      [57, "Mực Xanh"],
      [58, "Màu Trắng"],
      [59, "Màu Hồng"],
      [60, "Màu Xanh"],
      [61, "Màu Xanh Lá"],
      [64, "Mẫu 3"],
      [65, "Mẫu 2"],
      [66, "Mẫu 1"],
      [67, "Màu Xanh Dương"],
      [71, "Màu Xanh Lá"],
      [72, "Đen - Cam"],
      [73, "Xanh - Cam"],
      [74, "Tái Bản 2021"],
      [75, "Tái Bản 2021"],
      [76, "Xuất bản 2019"],
    ]);
    // productType is what old orders and the dashboard show.
    expect(after.variants[11].productType).toBe("Sổ Lò Xo Capybara - Mẫu 3 ");
    expect(after.tags).toEqual([
      [49, "Vãn Tình"],
      [49, "kĩ năng"],
      // The spelling with accents stays, and two accents are two words.
      [50, "tiểu thuyết"],
      [50, "má"],
      [50, "mã"],
      [54, "bút"],
      [54, "văn phòng phẩm"],
      [55, "bút"],
      [55, "Tâm lí"],
    ]);
    expect(output()).toContain('"Kĩ Năng" (trùng với "kĩ năng")');
    expect(output()).toContain('"tieu thuyet" (trùng với "tiểu thuyết")');

    lines = [];
    expect(await run(true)).toEqual({ planned: 0, changed: 0 });
    expect(lines.at(-1)).toBe("Đã ghi: 0 thay đổi.");
    expect(await snapshot()).toEqual(after);
  });

  test("chỉ điền ô đang trống, slug không trùng slug đã có", async () => {
    const [mine] = await t.db
      .insert(category)
      .values({ name: "Của tôi", slug: "cua-toi", color: "butter" })
      .returning();
    await t.db
      .update(Product)
      .set({ categoryId: mine.id, author: "Người khác" })
      .where(eq(Product.id, 34));
    await t.db
      .update(Product)
      .set({ slug: "dinh-luat-murphy" })
      .where(eq(Product.id, 25));
    await t.db
      .update(productVariants)
      .set({ label: "Hồng phấn" })
      .where(eq(productVariants.id, 59));

    await run(true);

    expect(await product(34)).toMatchObject({
      categoryId: mine.id,
      author: "Người khác",
      publisher: "NXB Hội Nhà Văn",
    });
    expect((await product(25)).slug).toBe("dinh-luat-murphy");
    expect((await product(27)).slug).toBe("dinh-luat-murphy-2");
    expect((await variants()).find((v) => v.id === 59)!.label).toBe(
      "Hồng phấn",
    );
  });

  test("id không có trong database và sản phẩm ngoài danh mục thì cảnh báo", async () => {
    await t.db.delete(Product).where(eq(Product.id, 32));
    await t.db
      .insert(Product)
      .values({ id: 99, title: "Thước kẻ", description: "Thước", price: 1 });

    await run(true);

    expect(output()).toContain("Cảnh báo: không có sản phẩm 32");
    expect(output()).toContain("Cảnh báo: sản phẩm 99 (Thước kẻ) chưa có danh mục");
    expect(await product(99)).toMatchObject({
      slug: "thuoc-ke",
      categoryId: null,
    });
  });

  test("updated chỉ đổi ở sản phẩm có thay đổi", async () => {
    await run(true);
    const old = new Date("2020-01-01T00:00:00Z");
    await t.db.execute(sql`UPDATE product SET updated = ${old.toISOString()}`);
    // Only a label of product 30 is missing now.
    await t.db
      .update(productVariants)
      .set({ label: null })
      .where(eq(productVariants.id, 59));

    expect(await run(true)).toEqual({ planned: 1, changed: 1 });

    for (const row of await products()) {
      expect(row.updated!.getTime() > old.getTime()).toBe(row.id === 30);
    }
  });
});

describe("cấu hình", () => {
  const env = {
    MIGRATE_URL: "postgres://u:secret@ep-a-pooler.ap.aws.neon.tech/db",
  };

  test("mặc định là xem trước, chỉ --apply mới ghi", () => {
    expect(readSeedConfig([], env)).toEqual({
      url: env.MIGRATE_URL,
      host: "ep-a.ap.aws.neon.tech",
      apply: false,
    });
    expect(readSeedConfig(["--apply"], env).apply).toBe(true);
  });

  test("tham số lạ thì dừng", () => {
    expect(() => readSeedConfig(["--apply", "--aply"], env)).toThrow("--aply");
  });

  test("thiếu MIGRATE_URL thì dừng, không dùng database mặc định", () => {
    expect(() =>
      readSeedConfig([], { POSTGRES_URL: env.MIGRATE_URL }),
    ).toThrow("MIGRATE_URL");
  });
});

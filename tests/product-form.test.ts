import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createProduct } from "@/server/actions/create-product";
import { createVariant } from "@/server/actions/create-variant";
import { deleteProduct } from "@/server/actions/delete-product";
import { withFreeSlug } from "@/server/catalog/slugs";
import { category, Product, productVariants, users } from "@/server/schema";
import { withoutUnchangedSlug } from "@/lib/unchanged-slug";
import { ProductSchema } from "@/types/product-shema";
import { VariantSchema } from "@/types/variant-schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));
vi.mock("@/server/auth", () => ({
  auth: async () => ({ user: { id: "ad", role: "admin" } }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("algoliasearch", () => ({
  default: () => ({
    initIndex: () => ({ saveObject: vi.fn(), partialUpdateObject: vi.fn() }),
  }),
}));

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;
let books: number;
let pens: number;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  holder.db = t.db;
  [{ id: books }, { id: pens }] = await t.db
    .insert(category)
    .values([
      { name: "Sách", slug: "sach", color: "mint" },
      { name: "Bút", slug: "but", color: "sky" },
    ])
    .returning();
  revalidatePath.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);
const input = () => ({
  title: "Đắc Nhân Tâm",
  descriptions: "Một quyển sách hay về cách sống với người khác, bìa mềm",
  price: "90.000",
  categoryId: books,
});
const all = () => t.db.select().from(Product).orderBy(Product.id);
const newest = async () => (await all()).at(-1)!;

describe("ProductSchema", () => {
  const parse = (values: object) =>
    ProductSchema.safeParse({ ...input(), categoryId: 1, ...values });

  test.each([
    ["9786047732180", "9786047732180"],
    ["978-604-77-3218-0", "9786047732180"],
    [" 978 604 773 2180 ", "9786047732180"],
    ["96385074", "96385074"],
    ["036000291452", "036000291452"],
    ["10036000291459", "10036000291459"],
    ["", null],
    ["  ", null],
    [null, null],
  ])("nhận GTIN %j thành %j", (gtin, expected) => {
    const result = parse({ gtin });
    expect(result.success && result.data.gtin).toBe(expected);
  });

  test.each([
    "9786047732181",
    "96385075",
    "036000291453",
    "10036000291450",
    "978604773218",
    "1234567",
    "abcdefgh",
  ])("từ chối GTIN %j", (gtin) => expect(parse({ gtin }).success).toBe(false));

  test("ô trống thành null, ô không gửi thì vẫn không có", () => {
    const result = parse({ author: "  ", publisher: " NXB Trẻ " });
    expect(result.success && result.data).toMatchObject({
      author: null,
      publisher: "NXB Trẻ",
    });
    expect(result.success && result.data.brand).toBeUndefined();
  });

  test.each(["author", "publisher", "brand"])("%s tối đa 120 ký tự", (key) => {
    expect(parse({ [key]: "a".repeat(120) }).success).toBe(true);
    expect(parse({ [key]: "a".repeat(121) }).success).toBe(false);
  });

  test.each(["!!!", " - ", "✨"])("từ chối đường dẫn %j", (slug) => {
    const result = parse({ slug });
    expect(!result.success && result.error.issues[0].message).toBe(
      "Đường dẫn cần có chữ hoặc số."
    );
  });

  test("chỉ gửi đường dẫn khi người dùng đổi nó", () => {
    const values = { title: "a", slug: "cu" };
    expect(withoutUnchangedSlug(values, false)).toEqual({ title: "a" });
    expect(withoutUnchangedSlug(values, undefined)).toEqual({ title: "a" });
    expect(withoutUnchangedSlug(values, true)).toEqual(values);
  });

  test.each([undefined, 0, 1.5])("danh mục %j bị từ chối", (categoryId) => {
    const result = parse({ categoryId });
    expect(!result.success && result.error.issues[0].message).toBe(
      "Bạn chọn một danh mục."
    );
  });
});

describe("createProduct", () => {
  test("lưu danh mục, thông tin thêm và slug từ tên", async () => {
    await createProduct({ ...input(), author: "Dale Carnegie", gtin: "" });

    expect(await newest()).toMatchObject({
      slug: "dac-nhan-tam",
      categoryId: books,
      author: "Dale Carnegie",
      gtin: null,
      price: 90000,
    });
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/",
        "/sitemap.xml",
        "/san-pham/dac-nhan-tam",
        "/danh-muc/sach",
      ])
    );
  });

  test("trùng tên thì slug có đuôi -2", async () => {
    await createProduct(input());
    await createProduct(input());

    expect((await newest()).slug).toBe("dac-nhan-tam-2");
  });

  test("đổi tên không đổi slug", async () => {
    await createProduct(input());
    const { id } = await newest();
    await createProduct({ ...input(), id, title: "Tên hoàn toàn khác" });
    expect((await newest()).slug).toBe("dac-nhan-tam");

    await createProduct({ ...input(), id, title: "Tên nữa", slug: "  " });
    await createProduct({ ...input(), id, title: "Tên khác nữa", slug: "" });
    expect((await newest()).slug).toBe("dac-nhan-tam");
  });

  test("slug sửa tay được chuẩn hóa, làm mới cả đường dẫn cũ", async () => {
    await createProduct(input());
    const { id } = await newest();
    revalidatePath.mockClear();

    await createProduct({ ...input(), id, slug: " Sách Hay Nhất! " });

    expect((await newest()).slug).toBe("sach-hay-nhat");
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/san-pham/dac-nhan-tam",
        "/san-pham/sach-hay-nhat",
      ])
    );
  });

  test("slug sửa tay trùng sản phẩm khác thì thêm đuôi", async () => {
    await createProduct(input());
    await createProduct({ ...input(), title: "Quyển khác", slug: "dac-nhan-tam" });

    expect((await newest()).slug).toBe("dac-nhan-tam-2");
  });

  test("sản phẩm cũ chưa có slug thì được tạo khi lưu", async () => {
    await createProduct({ ...input(), id: shop.products.so, title: "Sổ to to" });

    expect((await all())[0]).toMatchObject({
      slug: "so-to-to",
      categoryId: books,
    });
  });

  test("đổi danh mục làm mới cả danh mục cũ và mới", async () => {
    await createProduct(input());
    const { id } = await newest();
    revalidatePath.mockClear();

    await createProduct({ ...input(), id, categoryId: pens });

    expect(revalidated()).toEqual(
      expect.arrayContaining(["/danh-muc/sach", "/danh-muc/but"])
    );
  });

  test("ô để trống thì xóa giá trị, ô không gửi thì giữ", async () => {
    await createProduct({
      ...input(),
      author: "A",
      publisher: "B",
      gtin: "9786047732180",
    });
    const { id } = await newest();

    await createProduct({ ...input(), id, author: "" });

    expect(await newest()).toMatchObject({
      author: null,
      publisher: "B",
      gtin: "9786047732180",
    });
  });

  test("danh mục không còn thì báo lỗi tiếng Việt", async () => {
    const res = await createProduct({ ...input(), categoryId: 999999 });

    expect(res?.data).toEqual({
      error: "Danh mục này không còn nữa. Bạn chọn danh mục khác nhé.",
    });
    expect(await all()).toHaveLength(3);
  });

  test("sản phẩm không còn", async () => {
    const res = await createProduct({ ...input(), id: 999999 });
    expect(res?.data).toEqual({ error: "Không tìm thấy sản phẩm này." });
  });

  test("xóa sản phẩm làm mới trang của nó và danh mục", async () => {
    await createProduct(input());
    const { id } = await newest();
    revalidatePath.mockClear();

    await deleteProduct({ id });

    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/san-pham/dac-nhan-tam",
        "/danh-muc/sach",
        "/sitemap.xml",
      ])
    );
  });
});

describe("withFreeSlug", () => {
  const insert = (slug: string) =>
    t.db
      .insert(category)
      .values({ name: "x", slug, color: "pink" })
      .returning();

  test("người khác vừa lấy slug thì dùng đuôi tiếp theo", async () => {
    const taken = vi
      .fn()
      .mockResolvedValueOnce(new Set<string>())
      .mockResolvedValue(new Set(["sach"]));

    const [saved] = await withFreeSlug("sach", taken, insert);

    expect(saved.slug).toBe("sach-2");
  });

  test("vẫn trùng sau vài lần thì báo lỗi tiếng Việt", async () => {
    await expect(
      withFreeSlug("sach", async () => new Set(), insert)
    ).rejects.toThrow("Đường dẫn này vừa có người dùng. Bạn bấm lưu lại nhé.");
  });

  test("trùng khóa khác không phải trùng slug", async () => {
    const write = vi.fn(() =>
      t.db.insert(users).values({ id: "u1", email: "x@x.vn" })
    );

    await expect(
      withFreeSlug("moi", async () => new Set(), write)
    ).rejects.toMatchObject({ code: "23505" });
    expect(write).toHaveBeenCalledTimes(1);
  });

  test("lỗi khác thì giữ nguyên", async () => {
    await expect(
      withFreeSlug("moi", async () => new Set(), () => {
        throw new Error("boom");
      })
    ).rejects.toThrow("boom");
  });
});

describe("label của phân loại", () => {
  const variant = () => ({
    productId: shop.products.but,
    color: "#111111",
    productType: "Vàng",
    tag: ["bút"],
    variantImages: [{ url: "https://utfs.io/f/a.jpg", size: 1, name: "a" }],
  });
  const row = async (id: number) =>
    (
      await t.db
        .select()
        .from(productVariants)
        .where(eq(productVariants.id, id))
    )[0];

  test("tối đa 60 ký tự", () => {
    const parse = (label: string) =>
      VariantSchema.safeParse({ ...variant(), editMode: false, label });
    expect(parse("a".repeat(60)).success).toBe(true);
    expect(parse("a".repeat(61)).success).toBe(false);
  });

  test("lưu khi tạo, giữ khi không gửi, xóa khi để trống", async () => {
    await createVariant({ ...variant(), editMode: false, label: " Màu Vàng " });
    const created = (await t.db.select().from(productVariants)).find(
      (v) => v.productType === "Vàng"
    )!;
    expect(created.label).toBe("Màu Vàng");

    const edit = { ...variant(), editMode: true, id: created.id };
    await createVariant(edit);
    expect((await row(created.id)).label).toBe("Màu Vàng");

    await createVariant({ ...edit, label: "" });
    expect((await row(created.id)).label).toBeNull();
  });
});

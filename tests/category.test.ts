import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { deleteCategory } from "@/server/actions/delete-category";
import { reorderCategories } from "@/server/actions/reorder-categories";
import { saveCategory } from "@/server/actions/save-category";
import { categoryHasProducts } from "@/server/catalog/guards";
import type { Db } from "@/server/db-types";
import { category, Product } from "@/server/schema";
import { moveCategory } from "@/lib/move-category";
import { CategorySchema } from "@/types/category-schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));
vi.mock("@/server/tx", () => ({
  runTx: (fn: (tx: Db) => Promise<unknown>) => (holder.db as Db).transaction(fn),
}));
vi.mock("@/server/auth", () => ({
  auth: async () => ({ user: { id: "ad", role: "admin" } }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/server/catalog/guards", async (original) => {
  const actual = await original<typeof import("@/server/catalog/guards")>();
  return {
    ...actual,
    categoryHasProducts: vi.fn(actual.categoryHasProducts),
  };
});

const HAS_PRODUCTS = "Danh mục còn sản phẩm nên chưa xóa được.";

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  holder.db = t.db;
  revalidatePath.mockClear();
});
afterEach(async () => {
  await t.close();
});

const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);
const rows = () =>
  t.db.select().from(category).orderBy(category.order, category.id);
const names = async () => (await rows()).map((row) => row.name);
const add = (name: string, values: object = {}) =>
  saveCategory({ name, color: "mint", ...values });
const idOf = async (name: string) =>
  (await rows()).find((row) => row.name === name)!.id;

describe("CategorySchema", () => {
  const parse = (values: object) =>
    CategorySchema.safeParse({ name: "Sách", color: "mint", ...values });

  test.each([
    { name: " " },
    { name: "a".repeat(61) },
    { color: "red" },
    { description: "a".repeat(301) },
    { image: "https://example.com/a.jpg" },
    { image: "http://utfs.io/f/a.jpg" },
    { image: "abc" },
    { name: "!!!" },
    { slug: "!!!" },
    { slug: " - " },
  ])("từ chối %j", (values) => expect(parse(values).success).toBe(false));

  test("ô trống thành null", () => {
    const result = parse({ description: " ", image: "" });
    expect(result.success && result.data).toMatchObject({
      description: null,
      image: null,
    });
  });
});

describe("saveCategory", () => {
  test("danh mục mới đứng cuối, slug trùng thì thêm đuôi", async () => {
    await add("Sách");
    await add("Sach");

    expect(await rows()).toMatchObject([
      { slug: "sach", order: 0 },
      { slug: "sach-2", order: 1 },
    ]);
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/",
        "/sitemap.xml",
        "/categories/sach",
        "/dashboard/categories",
      ])
    );
    // The header and the footer of every page list the categories.
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  test("đổi tên không đổi slug, ô trống thì xóa mô tả", async () => {
    await add("Sách", { description: "Sách hay" });
    const id = await idOf("Sách");

    await add("Truyện", { id });
    expect((await rows())[0]).toMatchObject({
      slug: "sach",
      description: "Sách hay",
    });

    await add("Truyện", { id, description: "", slug: "" });
    expect((await rows())[0]).toMatchObject({
      slug: "sach",
      description: null,
    });
  });

  test("sửa danh mục làm mới đường dẫn cũ, mới và trang sản phẩm", async () => {
    await add("Sách");
    const id = await idOf("Sách");
    await t.db
      .update(Product)
      .set({ categoryId: id, slug: "so" })
      .where(eq(Product.id, shop.products.so));
    revalidatePath.mockClear();

    await add("Sách", { id, slug: "Sách Mới" });

    expect((await rows())[0].slug).toBe("sach-moi");
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/categories/sach",
        "/categories/sach-moi",
        "/product/so",
      ])
    );
  });

  test.each(["Sách", " SÁCH ", "Sách".normalize("NFD")])(
    "không tạo hai danh mục tên %j",
    async (name) => {
      await add("Sách");

      expect((await add(name))?.data).toEqual({
        error: "Đã có danh mục tên này.",
      });
      expect(await rows()).toHaveLength(1);
    }
  );

  test("sửa: không lấy tên của danh mục khác, giữ tên mình thì được", async () => {
    await add("Sách");
    await add("Bút");
    const id = await idOf("Bút");

    expect((await add("sách", { id }))?.data).toEqual({
      error: "Đã có danh mục tên này.",
    });
    expect((await add("BÚT", { id }))?.data?.success).toBeTruthy();
    expect(await names()).toEqual(["Sách", "BÚT"]);
  });

  test("danh mục không còn", async () => {
    const res = await add("Sách", { id: 999999 });
    expect(res?.data).toEqual({ error: "Không tìm thấy danh mục này." });
  });
});

describe("deleteCategory", () => {
  beforeEach(async () => {
    await add("Sách");
  });
  const fill = async (id: number) =>
    t.db.update(Product).set({ categoryId: id });

  test("còn sản phẩm thì không xóa", async () => {
    const id = await idOf("Sách");
    await fill(id);

    expect((await deleteCategory({ id }))?.data).toEqual({
      error: HAS_PRODUCTS,
    });
    expect(await rows()).toHaveLength(1);
  });

  test("sản phẩm vào sau lúc kiểm tra: cùng thông báo", async () => {
    const id = await idOf("Sách");
    await fill(id);
    vi.mocked(categoryHasProducts).mockResolvedValueOnce(false);

    expect((await deleteCategory({ id }))?.data).toEqual({
      error: HAS_PRODUCTS,
    });
  });

  test("danh mục trống thì xóa được", async () => {
    const id = await idOf("Sách");
    revalidatePath.mockClear();

    expect((await deleteCategory({ id }))?.data?.success).toBeTruthy();
    expect(await rows()).toEqual([]);
    expect(revalidated()).toEqual(
      expect.arrayContaining(["/", "/categories/sach", "/sitemap.xml"])
    );
    // The header and the footer of every page list the categories.
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});

describe("reorderCategories", () => {
  beforeEach(async () => {
    await add("An");
    await add("Ba");
    await add("Ca");
  });
  const move = async (name: string, direction: "up" | "down") =>
    reorderCategories({ id: await idOf(name), direction });

  test("lên và xuống", async () => {
    revalidatePath.mockClear();
    await move("Ca", "up");
    expect(await names()).toEqual(["An", "Ca", "Ba"]);
    // The header and the footer of every page list the categories.
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    await move("An", "down");
    expect(await names()).toEqual(["Ca", "An", "Ba"]);
    expect(revalidated()).toContain("/");
  });

  test("ở hai đầu thì giữ nguyên", async () => {
    await move("An", "up");
    await move("Ca", "down");
    expect(await names()).toEqual(["An", "Ba", "Ca"]);
  });

  test("order bằng nhau vẫn đổi đúng và đánh số lại", async () => {
    await t.db.update(category).set({ order: 0 });

    await move("Ca", "up");

    expect(await names()).toEqual(["An", "Ca", "Ba"]);
    expect((await rows()).map((row) => row.order)).toEqual([0, 1, 2]);
  });

  test("lỗi giữa chừng thì thứ tự giữ nguyên", async () => {
    // Moving "Ca" up writes "Ca" first and then "Ba": the second write fails.
    await t.db.execute(sql`
      CREATE FUNCTION fail_write() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'boom'; END $$`);
    await t.db.execute(sql`
      CREATE TRIGGER fail_ba BEFORE UPDATE ON category FOR EACH ROW
      WHEN (OLD.name = 'Ba') EXECUTE FUNCTION fail_write()`);
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await move("Ca", "up");

    expect(res?.serverError).toBeTruthy();
    expect(await names()).toEqual(["An", "Ba", "Ca"]);
    expect((await rows()).map((row) => row.order)).toEqual([0, 1, 2]);
    vi.restoreAllMocks();
  });

  test("danh mục không còn", async () => {
    const res = await reorderCategories({ id: 999999, direction: "up" });
    expect(res?.data).toEqual({ error: "Không tìm thấy danh mục này." });
  });
});

describe("moveCategory", () => {
  // What a second transaction reads after it waited for the first one: the
  // new numbers, still in the sequence of the old ones.
  const stale = [
    { id: 1, order: 0 },
    { id: 2, order: 2 },
    { id: 3, order: 1 },
  ];

  test("xếp lại theo order rồi mới di chuyển", () => {
    expect(moveCategory(stale, 2, "up")).toEqual([
      { id: 2, order: 1 },
      { id: 3, order: 2 },
    ]);
  });

  test("order bằng nhau thì theo id", () => {
    const rows = [
      { id: 2, order: 0 },
      { id: 1, order: 0 },
    ];
    expect(moveCategory(rows, 2, "up")).toEqual([{ id: 1, order: 1 }]);
  });

  test("ở đầu thì không đổi, không có thì null", () => {
    expect(moveCategory(stale, 1, "up")).toEqual([]);
    expect(moveCategory(stale, 9, "up")).toBeNull();
  });
});

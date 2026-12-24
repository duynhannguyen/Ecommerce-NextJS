import { eq, sql } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { addDiscountCode } from "@/server/actions/add-discount-code";
import { addReviews } from "@/server/actions/add-review";
import { createProduct } from "@/server/actions/create-product";
import { createVariant } from "@/server/actions/create-variant";
import { deleteDiscountCode } from "@/server/actions/delete-code";
import { setHidden } from "@/server/actions/set-hidden";
import { setStock } from "@/server/actions/set-stock";
import type { Db } from "@/server/db-types";
import {
  category,
  discountCode,
  discountCodeOrder,
  discountCodeProduct,
  orders,
  Product,
  reviews,
  variantsImages,
  variantsTags,
} from "@/server/schema";
import { GENERIC_ERROR } from "@/lib/generic-error";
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

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  shop = await seedShop(t.db);
  await t.db
    .update(Product)
    .set({ slug: "so" })
    .where(eq(Product.id, shop.products.so));
  holder.db = t.db;
  revalidatePath.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);

describe("addDiscountCode", () => {
  const add = (values: object = {}) =>
    addDiscountCode({
      couponCode: "SACH20",
      discountAmount: 20,
      discountType: "Percented",
      allProduct: false,
      products: [shop.products.so, shop.products.but],
      expiresAt: undefined as unknown as Date,
      ...values,
    });
  const codes = () => t.db.select().from(discountCode);
  const links = () => t.db.select().from(discountCodeProduct);

  test("lưu mã đã cắt khoảng trắng cùng các sản phẩm", async () => {
    const res = await add({ couponCode: "  SACH20 " });

    expect(res?.data?.success).toBeTruthy();
    expect((await codes()).map((c) => c.code)).toContain("SACH20");
    expect(await links()).toHaveLength(2);
  });

  test("lỗi giữa chừng thì không lưu gì", async () => {
    const res = await add({ products: [shop.products.so, 999999] });

    expect(res?.data).toEqual({ error: "Chưa tạo được mã. Bạn thử lại nhé." });
    expect(await codes()).toHaveLength(1);
    expect(await links()).toEqual([]);
  });

  test("trùng mã khác chữ hoa thường thì từ chối", async () => {
    const res = await add({ couponCode: " giam10 " });

    expect(res?.data).toEqual({ error: "Mã này đã có rồi." });
    expect(await codes()).toHaveLength(1);
  });

  test("không chọn sản phẩm nào thì báo lỗi", async () => {
    const res = await add({ products: undefined });

    expect(res?.data?.error).toBeTruthy();
    expect(await codes()).toHaveLength(1);
  });

  test("áp dụng cho tất cả thì không cần sản phẩm", async () => {
    const res = await add({ allProduct: true, products: [] });

    expect(res?.data?.success).toBeTruthy();
    expect(await links()).toEqual([]);
  });
});

test("xóa mã đã có đơn dùng thì giải thích lý do", async () => {
  const [order] = await t.db
    .insert(orders)
    .values({ userId: "u1", total: 1, status: "paid" })
    .returning();
  await t.db
    .insert(discountCodeOrder)
    .values({ orderId: order.id, discountCodeId: shop.couponId });

  expect((await deleteDiscountCode({ id: shop.couponId }))?.data).toEqual({
    error:
      "Mã này đã có đơn hàng dùng nên không xóa được. Bạn có thể tắt nó.",
  });
});

describe("đánh giá", () => {
  const review = (values: object = {}) =>
    addReviews({
      productId: shop.products.so,
      rating: 5,
      comments: "Giấy đẹp lắm",
      ...values,
    });
  const all = () => t.db.select().from(reviews);

  test("lưu đánh giá đã cắt khoảng trắng và làm mới trang sản phẩm", async () => {
    const res = await review({ comments: "  Giấy đẹp lắm  " });

    expect(res?.data?.success).toBeTruthy();
    expect((await all())[0].comments).toBe("Giấy đẹp lắm");
    expect(revalidated()).toContain("/san-pham/so");
  });

  test.each([0, 999999])("sản phẩm %i không có thì từ chối", async (id) => {
    const res = await review({ productId: id });

    expect(res?.data?.success).toBeUndefined();
    expect(await all()).toEqual([]);
  });

  test("sản phẩm ẩn thì từ chối", async () => {
    await t.db.update(Product).set({ hidden: true });

    expect((await review())?.data).toEqual({
      error: "Sản phẩm này không còn nữa.",
    });
    expect(await all()).toEqual([]);
  });

  test.each([
    { comments: "   " },
    { comments: "  chín chữ  " },
    { comments: "a".repeat(1001) },
    { rating: 0 },
    { rating: 6 },
    { rating: 4.5 },
  ])("từ chối %j", async (values) => {
    expect((await review(values))?.validationErrors).toBeTruthy();
  });

  test("lỗi database không lộ ra ngoài", async () => {
    // Postgres refuses a zero byte in text.
    const res = await review({ comments: "a\u0000 đủ mười ký tự" });
    expect(res).toEqual({ serverError: GENERIC_ERROR });
  });
});

describe("createProduct", () => {
  const input = { title: "Sổ to", descriptions: "Một quyển sổ to, giấy dày, bìa cứng, đủ dùng cả năm", price: "50000", categoryId: 1 };
  beforeEach(async () => {
    await t.db.insert(category).values({ name: "Sổ", slug: "so", color: "pink" });
  });

  test("lỗi database không lộ ra ngoài", async () => {
    const res = await createProduct({ ...input, title: "Sổ\u0000 to" });
    expect(res).toEqual({ serverError: GENERIC_ERROR });
  });

  test("tạo và sửa đều làm mới trang shop", async () => {
    await createProduct(input);
    expect(revalidated()).toContain("/");

    revalidatePath.mockClear();
    await createProduct({ ...input, id: shop.products.so });
    expect(revalidated()).toEqual(
      expect.arrayContaining(["/", "/san-pham/so"])
    );
  });
});

describe("product.updated", () => {
  const old = new Date("2020-01-01T00:00:00Z");
  const dated = async () =>
    (await t.db.select().from(Product).orderBy(Product.id)).map(
      (row) => row.updated!.getTime() > old.getTime(),
    );
  beforeEach(async () => {
    await t.db.insert(category).values({ name: "Sổ", slug: "so", color: "pink" });
    await t.db.update(Product).set({ updated: old });
  });

  test("sửa sản phẩm, ẩn phân loại và lưu tồn kho đều đổi ngày", async () => {
    await createProduct({
      id: shop.products.so,
      title: "Sổ to",
      descriptions: "Một quyển sổ to, giấy dày, bìa cứng, đủ dùng cả năm",
      price: "50000",
      categoryId: 1,
    });
    expect(await dated()).toEqual([true, false, false]);

    await setHidden({ kind: "variant", id: shop.variants.but, hidden: true });
    await setStock({ variantId: shop.variants.sach, stock: 5, expected: 1 });
    expect(await dated()).toEqual([true, true, true]);
  });
});

describe("createVariant, khi sửa", () => {
  const image = (url: string) => ({ url, name: url, size: 1 });
  const edit = (url: string) =>
    createVariant({
      editMode: true,
      id: shop.variants.soLimited,
      productId: shop.products.so,
      productType: "Xanh",
      color: "#0000ff",
      tag: ["moi"],
      variantImages: [image(url)],
    });
  const tags = async () =>
    (await t.db.select().from(variantsTags)).map(({ tag }) => tag);
  const urls = async () =>
    (await t.db.select().from(variantsImages)).map(({ url }) => url);

  test("lỗi khi lưu ảnh thì tag và ảnh cũ còn nguyên", async () => {
    await t.db
      .insert(variantsTags)
      .values({ variantId: shop.variants.soLimited, tag: "cu" });
    await t.db.insert(variantsImages).values({
      ...image("https://utfs.io/cu.jpg"),
      variantId: shop.variants.soLimited,
      order: 0,
    });
    await t.db.execute(
      sql.raw(`create function no_image() returns trigger language plpgsql
        as $$ begin raise exception 'no image'; end $$`)
    );
    await t.db.execute(
      sql.raw(`create trigger no_image before insert on "variantsImages"
        for each row execute function no_image()`)
    );

    const res = await edit("https://utfs.io/moi.jpg");

    expect(res?.data?.error).toBeTruthy();
    expect(await tags()).toEqual(["cu"]);
    expect(await urls()).toEqual(["https://utfs.io/cu.jpg"]);
  });
});

import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Home from "@/app/page";
import ProductPage from "@/app/products/[slug]/page";
import AddCart from "@/components/cart/add-cart";
import Coupon from "@/components/products/coupon";
import Reviews from "@/components/reviews/review";
import { ProductShowCase } from "@/components/products/product-showcase";
import { Products } from "@/components/products/products";
import { matchesStockFilter, maxToAdd, parseStockFilter } from "@/lib/stock";
import { createVariant } from "@/server/actions/create-variant";
import { deleteProduct } from "@/server/actions/delete-product";
import { deleteVariant } from "@/server/actions/delete-variant";
import { setHidden } from "@/server/actions/set-hidden";
import { setStock } from "@/server/actions/set-stock";
import { hasOrders } from "@/server/catalog/guards";
import { heldByVariant } from "@/server/catalog/held";
import {
  discountCode,
  discountCodeProduct,
  orderProduct,
  orders,
  Product,
  productVariants,
} from "@/server/schema";
import {
  SetHiddenSchema,
  SetStockSchema,
  VariantSchema,
} from "@/types/variant-schema";
import { createTestDb } from "./helpers/db";
import { propsOf } from "./helpers/props";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
  get pageDb() {
    return holder.db;
  },
}));
vi.mock("@/server/auth", () => ({
  auth: async () => ({ user: { id: "ad", role: "admin" } }),
}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("algoliasearch", () => ({
  default: () => ({
    initIndex: () => ({
      saveObject: vi.fn(),
      partialUpdateObject: vi.fn(),
      deleteObject: vi.fn(),
    }),
  }),
}));
vi.mock("@/components/products/algolia", () => ({ default: () => null }));
vi.mock("@/server/catalog/guards", async (original) => {
  const actual = await original<typeof import("@/server/catalog/guards")>();
  return { ...actual, hasOrders: vi.fn(actual.hasOrders) };
});

const HAS_ORDERS =
  "Mục này đã có đơn hàng nên không xóa được. Bạn có thể ẩn nó.";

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

async function sell(productId: number, variantId: number) {
  const [order] = await t.db
    .insert(orders)
    .values({ userId: "u1", total: 8500, status: "paid" })
    .returning();
  await t.db.insert(orderProduct).values({
    orderId: order.id,
    productId,
    productVariantId: variantId,
    quantity: 1,
  });
}
const variantRow = async (id: number) =>
  (
    await t.db
      .select()
      .from(productVariants)
      .where(eq(productVariants.id, id))
  )[0];
const productRow = async (id: number) =>
  (await t.db.select().from(Product).where(eq(Product.id, id)))[0];
const revalidated = () => revalidatePath.mock.calls.map(([path]) => path);

describe("hasOrders", () => {
  test("đúng cho sản phẩm và phân loại đã bán", async () => {
    await sell(shop.products.so, shop.variants.soLimited);

    expect(await hasOrders(t.db, { productId: shop.products.so })).toBe(true);
    expect(
      await hasOrders(t.db, { variantId: shop.variants.soLimited })
    ).toBe(true);
    expect(await hasOrders(t.db, { productId: shop.products.but })).toBe(false);
    expect(
      await hasOrders(t.db, { variantId: shop.variants.soUntracked })
    ).toBe(false);
  });
});

describe("schema", () => {
  const stock = (value: unknown) =>
    SetStockSchema.safeParse({ variantId: 1, stock: value, expected: null });

  test.each([-1, 1.5, 100001, "5", undefined])("từ chối tồn %j", (value) =>
    expect(stock(value).success).toBe(false));

  test.each([null, 0, 100000])("nhận tồn %j", (value) =>
    expect(stock(value).success).toBe(true));

  test("setHidden chỉ nhận product hoặc variant", () => {
    const input = { id: 1, hidden: true };
    expect(SetHiddenSchema.safeParse({ ...input, kind: "variant" }).success).toBe(
      true
    );
    expect(SetHiddenSchema.safeParse({ ...input, kind: "order" }).success).toBe(
      false
    );
  });

  const variant = (value: unknown) =>
    VariantSchema.safeParse({
      productId: 1,
      editMode: false,
      productType: "Xanh",
      color: "#0000ff",
      tag: ["sổ"],
      variantImages: [{ url: "https://x.test/a.jpg", size: 1, name: "a" }],
      stock: value,
    });

  test.each([
    ["", null],
    ["  ", null],
    [null, null],
    ["0", 0],
    ["12", 12],
  ])("VariantSchema đọc ô tồn kho %j thành %j", (value, expected) => {
    const result = variant(value);
    expect(result.success && result.data.stock).toBe(expected);
  });

  test.each(["-1", "1.5", "abc", "0x10", "1e3"])(
    "VariantSchema từ chối ô tồn kho %j",
    (value) => expect(variant(value).success).toBe(false)
  );
});

describe("bộ lọc và giới hạn số lượng", () => {
  const item = (hidden: boolean, ...variants: [number | null, boolean?][]) => ({
    hidden,
    variants: variants.map(([stock, h]) => ({ stock, hidden: h ?? false })),
  });

  test("lọc theo tình trạng", () => {
    expect(matchesStockFilter(item(false, [5]), "low")).toBe(true);
    expect(matchesStockFilter(item(false, [6], [null], [0]), "low")).toBe(false);
    expect(matchesStockFilter(item(false, [0]), "out")).toBe(true);
    expect(matchesStockFilter(item(false, [null]), "out")).toBe(false);
    expect(matchesStockFilter(item(true, [1]), "hidden")).toBe(true);
    expect(matchesStockFilter(item(false, [1], [1, true]), "hidden")).toBe(true);
    expect(matchesStockFilter(item(false, [1]), "hidden")).toBe(false);
    expect(matchesStockFilter(item(false), "all")).toBe(true);
  });

  test("giá trị lạ trên URL là Tất cả", () => {
    expect(parseStockFilter("out")).toBe("out");
    expect(parseStockFilter("x")).toBe("all");
    expect(parseStockFilter(undefined)).toBe("all");
  });

  test("số lượng thêm được tính cả số đã có trong giỏ", () => {
    expect(maxToAdd(3, 0)).toBe(3);
    expect(maxToAdd(3, 2)).toBe(1);
    expect(maxToAdd(3, 5)).toBe(0);
    expect(maxToAdd(0, 0)).toBe(0);
    expect(maxToAdd(null, 2)).toBe(99);
    expect(maxToAdd(undefined, 2)).toBe(99);
    expect(maxToAdd(1000, 0)).toBe(99);
  });
});

describe("setStock", () => {
  const id = () => shop.variants.soLimited;

  test("ghi khi tồn vẫn như admin đã thấy, và làm mới các trang", async () => {
    const result = await setStock({ variantId: id(), stock: 8, expected: 3 });

    expect(result?.data).toMatchObject({ stock: 8 });
    expect((await variantRow(id())).stock).toBe(8);
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/",
        "/dashboard/products",
        `/products/${id()}`,
        `/products/${shop.variants.soUntracked}`,
      ])
    );
  });

  test("không ghi đè khi tồn vừa thay đổi", async () => {
    const result = await setStock({ variantId: id(), stock: 8, expected: 4 });

    expect(result?.data).toEqual({
      error: "Tồn kho vừa thay đổi, hiện còn 3. Bạn kiểm tra rồi lưu lại nhé.",
      stock: 3,
    });
    expect((await variantRow(id())).stock).toBe(3);
    expect(revalidated()).toEqual(["/dashboard/products"]);
  });

  test("so được cả giá trị null", async () => {
    const untracked = shop.variants.soUntracked;
    await setStock({ variantId: untracked, stock: 4, expected: null });
    expect((await variantRow(untracked)).stock).toBe(4);

    const stale = await setStock({
      variantId: untracked,
      stock: 9,
      expected: null,
    });
    expect(stale?.data).toMatchObject({ stock: 4 });

    await setStock({ variantId: untracked, stock: null, expected: 4 });
    expect((await variantRow(untracked)).stock).toBeNull();

    const tracked = await setStock({
      variantId: untracked,
      stock: 1,
      expected: 4,
    });
    expect(tracked?.data).toEqual({
      error:
        "Tồn kho vừa thay đổi, hiện đang chưa theo dõi. Bạn kiểm tra rồi lưu lại nhé.",
      stock: null,
    });
  });

  test("phân loại không còn", async () => {
    const result = await setStock({
      variantId: 999999,
      stock: 1,
      expected: null,
    });
    expect(result?.data?.error).toBe("Không tìm thấy phân loại này.");
  });
});

describe("setHidden", () => {
  test("ẩn sản phẩm không đổi hidden của từng phân loại", async () => {
    await setHidden({ kind: "product", id: shop.products.so, hidden: true });

    expect((await productRow(shop.products.so)).hidden).toBe(true);
    expect((await variantRow(shop.variants.soLimited)).hidden).toBe(false);
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/",
        "/dashboard/products",
        `/products/${shop.variants.soLimited}`,
        `/products/${shop.variants.soUntracked}`,
      ])
    );
  });

  test("ẩn một phân loại", async () => {
    const id = shop.variants.soLimited;
    await setHidden({ kind: "variant", id, hidden: true });

    expect((await variantRow(id)).hidden).toBe(true);
    expect((await productRow(shop.products.so)).hidden).toBe(false);
    expect(revalidated()).toContain(`/products/${shop.variants.soUntracked}`);
  });
});

describe("xóa", () => {
  test("mục đã có đơn thì không xóa", async () => {
    await sell(shop.products.so, shop.variants.soLimited);

    const product = await deleteProduct({ id: shop.products.so });
    const variant = await deleteVariant({ id: shop.variants.soLimited });

    expect(product?.data).toEqual({ error: HAS_ORDERS });
    expect(variant?.data).toEqual({ error: HAS_ORDERS });
    expect(await variantRow(shop.variants.soLimited)).toBeDefined();
  });

  test("đơn đến sau lúc kiểm tra: khóa ngoại cho cùng thông báo", async () => {
    await sell(shop.products.so, shop.variants.soLimited);
    vi.mocked(hasOrders)
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(false);

    const product = await deleteProduct({ id: shop.products.so });
    const variant = await deleteVariant({ id: shop.variants.soLimited });

    expect(product?.data).toEqual({ error: HAS_ORDERS });
    expect(variant?.data).toEqual({ error: HAS_ORDERS });
  });

  test("mục chưa có đơn thì xóa được", async () => {
    const variant = await deleteVariant({ id: shop.variants.soLimited });
    const product = await deleteProduct({ id: shop.products.but });

    expect(variant?.data?.success).toBeTruthy();
    expect(product?.data?.success).toBeTruthy();
    expect(await variantRow(shop.variants.soLimited)).toBeUndefined();
    expect(await productRow(shop.products.but)).toBeUndefined();
  });

  test("xóa xong thì trang shop bỏ món đó ngay", async () => {
    await deleteVariant({ id: shop.variants.soLimited });
    expect(revalidated()).toEqual(
      expect.arrayContaining([
        "/",
        `/products/${shop.variants.soLimited}`,
        `/products/${shop.variants.soUntracked}`,
      ])
    );

    revalidatePath.mockClear();
    await deleteProduct({ id: shop.products.so });
    expect(revalidated()).toEqual(
      expect.arrayContaining(["/", `/products/${shop.variants.soUntracked}`])
    );
  });
});

describe("createVariant", () => {
  const input = {
    color: "#111111",
    productType: "Vàng",
    tag: ["sổ"],
    variantImages: [{ url: "https://x.test/a.jpg", size: 1, name: "a" }],
  };

  test("sửa phân loại giữ nguyên stock và hidden", async () => {
    const id = shop.variants.soLimited;
    await t.db
      .update(productVariants)
      .set({ hidden: true })
      .where(eq(productVariants.id, id));

    await createVariant({
      ...input,
      editMode: true,
      id,
      productId: shop.products.so,
      stock: 50,
    });

    expect(await variantRow(id)).toMatchObject({
      productType: "Vàng",
      stock: 3,
      hidden: true,
    });
  });

  test.each([
    ["", null],
    ["7", 7],
  ])("phân loại mới với ô tồn kho %j lưu %j", async (stock, expected) => {
    await createVariant({
      ...input,
      editMode: false,
      productId: shop.products.but,
      stock: stock as unknown as number,
    });

    const [row] = await t.db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productType, "Vàng"));
    expect(row.stock).toBe(expected);
  });
});

describe("trang bán hàng bỏ qua mục ẩn", () => {
  const hide = async () => {
    await t.db
      .update(Product)
      .set({ hidden: true })
      .where(eq(Product.id, shop.products.but));
    await t.db
      .update(productVariants)
      .set({ hidden: true })
      .where(eq(productVariants.id, shop.variants.soLimited));
  };
  const open = (id: number) => ProductPage({ params: { slug: String(id) } });

  test("trang chủ", async () => {
    await hide();
    const { variants } = propsOf(await Home(), Products);

    expect(variants.map((v: { id: number }) => v.id).sort()).toEqual(
      [shop.variants.soUntracked, shop.variants.sach].sort()
    );
  });

  test("mục ẩn → 404", async () => {
    await hide();
    const notFound = { digest: "NEXT_NOT_FOUND" };

    await expect(open(shop.variants.but)).rejects.toMatchObject(notFound);
    await expect(open(shop.variants.soLimited)).rejects.toMatchObject(notFound);
  });

  test("trang sản phẩm không liệt kê phân loại ẩn", async () => {
    await hide();
    const page = await open(shop.variants.soUntracked);

    expect(
      propsOf(page, ProductShowCase).variants.map((v: { id: number }) => v.id)
    ).toEqual([shop.variants.soUntracked]);
    expect(propsOf(page, AddCart).variantId).toBe(shop.variants.soUntracked);
  });
});

test("đang giữ: cộng hàng của đơn chờ thanh toán và đơn đã thanh toán", async () => {
  const hold = async (userId: string, status: string, reserved: number) => {
    const [order] = await t.db
      .insert(orders)
      .values({ userId, total: 1, status })
      .returning();
    await t.db.insert(orderProduct).values({
      orderId: order.id,
      productId: shop.products.but,
      productVariantId: shop.variants.but,
      quantity: reserved,
      reservedQuantity: reserved,
    });
  };
  await hold("u1", "awaiting_payment", 2);
  await hold("u2", "paid", 3);
  await hold("u1", "cancelled", 5);
  await hold("u2", "shipping", 7);
  await sell(shop.products.so, shop.variants.soLimited);

  expect(await heldByVariant(t.db)).toEqual(new Map([[shop.variants.but, 5]]));
});

describe("trang sản phẩm", () => {
  const open = (slug: string) => ProductPage({ params: { slug } });

  test.each(["0", "-1", "1.5", "1e3", "0x1", "abc", "2147483648", "9".repeat(30)])(
    "địa chỉ %s → 404",
    async (slug) => {
      await expect(open(slug)).rejects.toMatchObject({
        digest: "NEXT_NOT_FOUND",
      });
    }
  );

  test("chỉ hiện mã dùng được, và chỉ gửi id với code", async () => {
    const past = new Date("2000-01-01");
    const codes = await t.db
      .insert(discountCode)
      .values(
        [
          { code: "DUNGDUOC" },
          { code: "CONLUOT", limit: 2, uses: null },
          { code: "DATAT", isActive: false },
          { code: "HETHAN", expiresAt: past },
          { code: "HETLUOT", limit: 1, uses: 1 },
        ].map((values) => ({
          discountAmount: 10,
          discountType: "Percented" as const,
          ...values,
        }))
      )
      .returning();
    await t.db.insert(discountCodeProduct).values(
      codes.map(({ id }) => ({ discountCodeId: id, productId: shop.products.so }))
    );

    const page = await open(String(shop.variants.soLimited));
    const { couponList } = propsOf(page, Coupon);

    expect(couponList.sort((a: any, b: any) => a.code.localeCompare(b.code))).toEqual(
      [codes[1], codes[0]].map(({ id, code }) => ({ id, code }))
    );
    expect(propsOf(page, Reviews)).toEqual({ productId: shop.products.so });
  });
});

test("tạo và sửa phân loại làm mới mọi trang của sản phẩm", async () => {
  const input = {
    color: "#111111",
    productType: "Vàng",
    tag: ["sổ"],
    variantImages: [{ url: "https://x.test/a.jpg", size: 1, name: "a" }],
    productId: shop.products.so,
    stock: null,
  };
  const pages = [
    "/",
    `/products/${shop.variants.soLimited}`,
    `/products/${shop.variants.soUntracked}`,
  ];
  await createVariant({ ...input, editMode: false });
  expect(revalidated()).toEqual(expect.arrayContaining(pages));

  revalidatePath.mockClear();
  await createVariant({ ...input, editMode: true, id: shop.variants.soLimited });
  expect(revalidated()).toEqual(expect.arrayContaining(pages));
});

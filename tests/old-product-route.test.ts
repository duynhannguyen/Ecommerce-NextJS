import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "@/app/products/[slug]/route";
import { Product, productVariants, variantsImages } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;
let shop: Awaited<ReturnType<typeof seedShop>>;

beforeEach(async () => {
  t = await createTestDb();
  holder.db = t.db;
  shop = await seedShop(t.db);
  await t.db
    .update(Product)
    .set({ slug: "so-tay" })
    .where(eq(Product.id, shop.products.so));
  await t.db.insert(variantsImages).values({
    variantId: shop.variants.soUntracked,
    url: "a",
    size: 1,
    name: "a",
    order: 0,
  });
});
afterEach(async () => {
  await t.close();
});

const open = (slug: string) =>
  GET(new Request(`http://shop.test/products/${slug}`), { params: { slug } });

test("link cũ chuyển 308 sang trang sản phẩm, giữ phân loại", async () => {
  const res = await open(String(shop.variants.soLimited));

  expect(res.status).toBe(308);
  expect(res.headers.get("location")).toBe(
    `/san-pham/so-tay?phan-loai=${shop.variants.soLimited}`,
  );
});

test("phân loại ẩn vẫn chuyển sang sản phẩm đang bán", async () => {
  await t.db
    .update(productVariants)
    .set({ hidden: true })
    .where(eq(productVariants.id, shop.variants.soLimited));

  expect((await open(String(shop.variants.soLimited))).status).toBe(308);
});

test("sản phẩm ẩn → 404", async () => {
  await t.db.update(Product).set({ hidden: true });

  expect((await open(String(shop.variants.soLimited))).status).toBe(404);
});

test.each(["999999", "0", "-1", "1.5", "1e3", "abc", "2147483648", "9".repeat(30)])(
  "địa chỉ %s → 404 có link về trang chủ",
  async (slug) => {
    const res = await open(slug);

    expect(res.status).toBe(404);
    expect(res.headers.get("content-type")).toBe("text/html; charset=utf-8");
    const html = await res.text();
    expect(html).toContain('href="/"');
    expect(html).toContain("Không tìm thấy");
  },
);

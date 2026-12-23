import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import ProductPage from "@/app/san-pham/[slug]/page";
import ProductView from "@/components/product/product-view";
import Reviews from "@/components/reviews/review";
import { Product, reviews, users, variantsImages } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { propsOf } from "./helpers/props";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
vi.mock("@/components/reviews/review-form", () => ({ default: () => null }));
vi.mock("@/server", () => ({
  get pageDb() {
    return holder.db;
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  t = await createTestDb();
  holder.db = t.db;
});
afterEach(async () => {
  await t.close();
});

test("trang sản phẩm chỉ gửi tên và ảnh của người đánh giá ra trình duyệt", async () => {
  const shop = await seedShop(t.db);
  await t.db
    .update(users)
    .set({ name: "Lan", email: "lan@x.test", password: "$2b$10$hash" })
    .where(eq(users.id, "u1"));
  await t.db
    .update(Product)
    .set({ slug: "so" })
    .where(eq(Product.id, shop.products.so));
  await t.db.insert(variantsImages).values({
    variantId: shop.variants.soLimited,
    url: "a",
    size: 1,
    name: "a",
    order: 0,
  });
  await t.db.insert(reviews).values({
    userId: "u1",
    productId: shop.products.so,
    rating: 5,
    comments: "Giấy đẹp",
  });

  // What the page gives to its components. Those go to the browser.
  const tree = await ProductPage({ params: { slug: "so" } });
  const page = JSON.stringify([
    propsOf(tree, ProductView).variants,
    propsOf(tree, ProductView).coupons,
    propsOf(tree, Reviews),
  ]);

  expect(page).toContain("Lan");
  expect(page).toContain("Giấy đẹp");
  expect(page).not.toMatch(/\$2b\$|lan@x\.test|password|twoFactor|userId|"u1"/);
});

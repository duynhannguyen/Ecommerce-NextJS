import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Reviews from "@/components/reviews/review";
import { reviews, users } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

const holder = vi.hoisted(() => ({ db: undefined as any }));
vi.mock("@/server", () => ({
  get pageDb() {
    return holder.db;
  },
}));
vi.mock("@/components/reviews/review-form", () => ({ default: () => null }));

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeEach(async () => {
  t = await createTestDb();
  holder.db = t.db;
});
afterEach(async () => {
  await t.close();
});

test("đánh giá chỉ gửi tên và ảnh của người viết ra trình duyệt", async () => {
  const shop = await seedShop(t.db);
  await t.db
    .update(users)
    .set({ name: "Lan", email: "lan@x.test", password: "$2b$10$hash" })
    .where(eq(users.id, "u1"));
  await t.db.insert(reviews).values({
    userId: "u1",
    productId: shop.products.so,
    rating: 5,
    comments: "Giấy đẹp",
  });

  const page = JSON.stringify(await Reviews({ productId: shop.products.so }));

  expect(page).toContain("Lan");
  expect(page).toContain("Giấy đẹp");
  expect(page).not.toMatch(/\$2b\$|lan@x\.test|password|twoFactor|userId|"u1"/);
});

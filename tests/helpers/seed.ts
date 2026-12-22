import type { Db } from "@/server/db-types";
import {
  Product,
  discountCode,
  productVariants,
  users,
} from "@/server/schema";

/** A small shop: two customers, one admin, three products and one coupon. */
export async function seedShop(db: Db) {
  await db.insert(users).values([
    { id: "u1", email: "u1@example.com", role: "user" },
    { id: "u2", email: "u2@example.com", role: "user" },
    { id: "ad", email: "ad@example.com", role: "admin" },
  ]);

  const [so, but, sach] = await db
    .insert(Product)
    .values([
      { title: "Sổ", description: "Sổ", price: 26000 },
      { title: "Bút", description: "Bút", price: 8500 },
      { title: "Sách", description: "Sách", price: 90000 },
    ])
    .returning();

  const [soLimited, soUntracked, butVariant, sachVariant] = await db
    .insert(productVariants)
    .values([
      { productId: so.id, productType: "Xanh", color: "#0000ff", stock: 3 },
      { productId: so.id, productType: "Đỏ", color: "#ff0000", stock: null },
      { productId: but.id, productType: "Đen", color: "#000000", stock: 10 },
      { productId: sach.id, productType: "Bìa mềm", color: "#ffffff", stock: 1 },
    ])
    .returning();

  const [coupon] = await db
    .insert(discountCode)
    .values({
      code: "GIAM10",
      discountAmount: 10,
      discountType: "Percented",
      allProducts: true,
      limit: 1,
    })
    .returning();

  return {
    users: { u1: "u1", u2: "u2", admin: "ad" },
    products: { so: so.id, but: but.id, sach: sach.id },
    variants: {
      soLimited: soLimited.id,
      soUntracked: soUntracked.id,
      but: butVariant.id,
      sach: sachVariant.id,
    },
    couponId: coupon.id,
  };
}

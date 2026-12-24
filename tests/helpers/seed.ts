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

// [product id, title, price]
export const CATALOG_PRODUCTS: [number, string, number][] = [
  [25, "Bạn Đắt Giá Bao Nhiêu?", 90000],
  [26, "Manifest - 7 Bước Để Thay Đổi Cuộc Đời Bạn Mãi Mãi", 90000],
  [27, "Định Luật Murphy", 90000],
  [28, "Bút Máy Chipy - Thiên Long FTC-020", 40000],
  [29, "Hộp 6 Ống Mực Bút Máy Chipy", 20000],
  [30, "Sổ Lò Xo Chic Kit B5 - Kẻ Ngang - 80 Trang 70gsm", 26000],
  [31, "Sổ Lò Xo Capybara - Không Kẻ 154 Trang - WanLongDa ZZ-265", 26000],
  [32, "Kéo Học Sinh 180 mm - Deli ENS055", 15000],
  [33, "Bút Chì Gỗ HB Maped", 8500],
  [34, "Tuổi Trẻ Đáng Giá Bao Nhiêu", 90000],
  [35, "Lối Sống Tối Giản Của Người Nhật", 90000],
  [36, "Đàn Ông Sao Hỏa Đàn Bà Sao Kim", 90000],
];

const CHIPY = "Bút Máy Chipy - Thiên Long FTC-020 - Thân Hồng";
const INK = "Thiên Long FPIC-020";
const CHIC = "Sổ Lò Xo Chic Kit B5 - Foldermate 42719";
const SCISSORS = "Kéo Học Sinh 180 mm - Deli ENS055";

// [variant id, product id, productType]
export const CATALOG_VARIANTS: [number, number, string][] = [
  [49, 25, "Bạn Đắt Giá Bao Nhiêu? ( Tái bản 2021 )"],
  [50, 26, "Manifest - 7 Bước Để Thay Đổi Cuộc Đời Bạn Mãi Mãi  ( Tái bản 2023)"],
  [52, 27, "Định Luật Murphy ( Tái bản 2024 )"],
  [54, 28, `${CHIPY} - Mực Tím`],
  [55, 28, `${CHIPY} - Mực Xanh`],
  [56, 29, `${INK} - Mực Đen`],
  [57, 29, `${INK} - Mực Xanh`],
  [58, 30, `${CHIC} - Màu Trắng`],
  [59, 30, `${CHIC} - Màu Hồng`],
  [60, 30, `${CHIC} - Màu Xanh`],
  [61, 30, `${CHIC} - Màu Xanh Lá`],
  [64, 31, "Sổ Lò Xo Capybara - Mẫu 3 "],
  [65, 31, "Sổ Lò Xo Capybara - Mẫu 2"],
  [66, 31, "Sổ Lò Xo Capybara - Mẫu 1"],
  [67, 32, `${SCISSORS} - Màu Xanh Dương`],
  [71, 32, `${SCISSORS} - Màu Xanh Lá`],
  [72, 33, "Bút Chì Gỗ HB Maped 851721 Đen - Cam"],
  [73, 33, "Bút Chì Gỗ HB Maped 851721 Xanh - Cam"],
  [74, 34, "Tuổi Trẻ Đáng Giá Bao Nhiêu (Tái Bản 2021)"],
  [75, 35, "Lối Sống Tối Giản Của Người Nhật (Tái Bản 2021)"],
  [76, 36, "Đàn Ông Sao Hỏa Đàn Bà Sao Kim ( Xuất bản 2019 )"],
];

/** The products and variants of the real shop, with their ids. */
export async function seedCatalogShop(db: Db) {
  await db.insert(Product).values(
    CATALOG_PRODUCTS.map(([id, title, price]) => ({
      id,
      title,
      price,
      description: title,
    })),
  );
  await db.insert(productVariants).values(
    CATALOG_VARIANTS.map(([id, productId, productType]) => ({
      id,
      productId,
      productType,
      color: "#000000",
    })),
  );
}

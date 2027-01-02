import "server-only";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Db } from "../db-types";
import { errorKind } from "../orders/log-failure";
import { Product, category } from "../schema";

type CatalogSlugs = { product?: string | null; category?: string | null };

/** Call after each change that an admin makes to the catalog. */
export function revalidateCatalog(slugs: CatalogSlugs = {}) {
  revalidatePath("/");
  revalidatePath("/town");
  revalidatePath("/sitemap.xml");
  revalidatePath("/dashboard/products");
  if (slugs.product) revalidatePath(`/product/${slugs.product}`);
  if (slugs.category) revalidatePath(`/categories/${slugs.category}`);
}

/**
 * The pages of one product. Read them before a delete or a change of slug or
 * category: after it the old ones are gone.
 */
export async function productPages(db: Db, productId: number) {
  const [slugs] = await db
    .select({ product: Product.slug, category: category.slug })
    .from(Product)
    .leftJoin(category, eq(category.id, Product.categoryId))
    .where(eq(Product.id, productId));
  return slugs;
}

export async function revalidateProduct(db: Db, productId: number) {
  revalidateCatalog(await productPages(db, productId));
}

/** The customer waits for the answer, so the refresh gets only this long. */
const STOCK_REFRESH_MS = 1500;

/**
 * After a hold or a release changed the stock of these products. It never
 * throws: the order is saved, and the pages refresh themselves later anyway.
 */
export async function revalidateStock(db: Db, productIds: Iterable<number>) {
  const ids = Array.from(new Set(productIds));
  if (ids.length === 0) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const read = db
      .select({ product: Product.slug, category: category.slug })
      .from(Product)
      .leftJoin(category, eq(category.id, Product.categoryId))
      .where(inArray(Product.id, ids));
    const pages = await Promise.race([
      read,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Stock refresh timed out")),
          STOCK_REFRESH_MS,
        );
      }),
    ]);
    pages.forEach(revalidateCatalog);
  } catch (error) {
    console.error("Could not revalidate after a stock change", {
      productIds: ids,
      ...errorKind(error),
    });
  } finally {
    clearTimeout(timer);
  }
}

/** The header and the footer list the categories on every page. */
export function revalidateNavigation() {
  revalidatePath("/", "layout");
}

/** A category and the pages of its products: they show it in the breadcrumb. */
export async function revalidateCategory(
  db: Db,
  categoryId: number,
  ...slugs: string[]
) {
  revalidateNavigation();
  revalidatePath("/dashboard/categories");
  for (const slug of slugs) revalidateCatalog({ category: slug });
  const rows = await db
    .select({ product: Product.slug })
    .from(Product)
    .where(eq(Product.categoryId, categoryId));
  for (const { product } of rows) {
    if (product) revalidatePath(`/product/${product}`);
  }
}

/** The banners are on the home page and in the town. */
export function revalidateBanners() {
  revalidatePath("/");
  revalidatePath("/town");
  revalidatePath("/dashboard/banners");
}

/** Flash sale prices are on the cards, the product pages and the sale page. */
export function revalidateFlashSales() {
  revalidateCatalog();
  // The header has a link "Flash sale" while a sale runs.
  revalidateNavigation();
  revalidatePath("/flash-sale");
  revalidatePath("/dashboard/flash-sales");
}

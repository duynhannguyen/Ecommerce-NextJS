import "server-only";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { Db } from "../db-types";
import { Product, category, productVariants } from "../schema";

type CatalogSlugs = { product?: string | null; category?: string | null };

/** Call after each change that an admin makes to the catalog. */
export function revalidateCatalog(slugs: CatalogSlugs = {}) {
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath("/dashboard/products");
  if (slugs.product) revalidatePath(`/san-pham/${slugs.product}`);
  if (slugs.category) revalidatePath(`/danh-muc/${slugs.category}`);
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
  const variants = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));
  return { slugs, variantIds: variants.map(({ id }) => id) };
}

export function revalidateProductPages({
  slugs,
  variantIds,
}: Awaited<ReturnType<typeof productPages>>) {
  revalidateCatalog(slugs);
  // Every page of a product also lists its sibling variants.
  for (const id of variantIds) revalidatePath(`/products/${id}`);
}

export async function revalidateProduct(db: Db, productId: number) {
  revalidateProductPages(await productPages(db, productId));
}

/** A category and the pages of its products: they show it in the breadcrumb. */
export async function revalidateCategory(
  db: Db,
  categoryId: number,
  ...slugs: string[]
) {
  revalidatePath("/dashboard/categories");
  for (const slug of slugs) revalidateCatalog({ category: slug });
  const products = await db
    .select({ id: Product.id })
    .from(Product)
    .where(eq(Product.categoryId, categoryId));
  for (const { id } of products) await revalidateProduct(db, id);
}

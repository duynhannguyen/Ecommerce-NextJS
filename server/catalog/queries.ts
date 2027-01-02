import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  SQL,
} from "drizzle-orm";
import { applyFilter, uniqueTags } from "@/lib/catalog-params";
import { formatDiscount } from "@/lib/format-discount-type";
import { htmlToText } from "@/lib/plain-text";
import { getReviewAvarage } from "@/lib/review-avarage";
import { isCouponUsable } from "@/lib/pricing/coupon";
import { variantLabel } from "@/lib/variant-label";
import type { Db } from "../db-types";
import { loadOffers } from "../flash-sale/offers";
import {
  category,
  discountCode,
  discountCodeProduct,
  Product,
  productVariants,
  reviews,
  variantsImages,
  variantsTags,
} from "../schema";
import type {
  CatalogFilter,
  CategoryView,
  ProductCard,
  ProductDetail,
  VariantView,
} from "./types";

const CATEGORY_REF = {
  id: true,
  name: true,
  slug: true,
  color: true,
} as const;

/**
 * The products on sale: not hidden, with a slug, a visible variant and an
 * image. One query, newest first.
 */
async function loadProducts(db: Db, where?: SQL) {
  const rows = await db.query.Product.findMany({
    columns: {
      id: true,
      slug: true,
      title: true,
      price: true,
      created: true,
    },
    where: and(eq(Product.hidden, false), isNotNull(Product.slug), where),
    orderBy: [desc(Product.created), desc(Product.id)],
    with: {
      category: { columns: CATEGORY_REF },
      productVariants: {
        columns: {
          id: true,
          label: true,
          productType: true,
          color: true,
          stock: true,
        },
        where: eq(productVariants.hidden, false),
        orderBy: asc(productVariants.id),
        with: {
          variantsImages: {
            columns: { url: true },
            orderBy: [asc(variantsImages.order), asc(variantsImages.id)],
          },
          variantsTags: {
            columns: { tag: true },
            orderBy: asc(variantsTags.id),
          },
        },
      },
    },
  });

  const shown = rows.filter((row) =>
    row.productVariants.some((v) => v.variantsImages.length > 0),
  );
  const asOf = new Date();
  const offers = await loadOffers(
    db,
    shown.map((row) => row.id),
    asOf,
  );
  return shown.map((row): ProductCard => {
    const variants: VariantView[] = row.productVariants.map((variant) => {
      const label = variantLabel(variant);
      return {
        id: variant.id,
        label,
        color: variant.color,
        stock: variant.stock,
        images: variant.variantsImages.map(({ url }) => ({
          url,
          alt: `${row.title}, ${label}`,
        })),
      };
    });
    return {
      id: row.id,
      slug: row.slug!,
      title: row.title,
      price: Math.round(row.price),
      category: row.category,
      variants,
      tags: uniqueTags(
        row.productVariants.flatMap((v) =>
          v.variantsTags.map(({ tag }) => tag),
        ),
      ),
      createdAt: (row.created ?? new Date(0)).toISOString(),
      offers: offers.get(row.id) ?? [],
      asOf: asOf.toISOString(),
    };
  });
}

const firstImageOnly = (card: ProductCard): ProductCard => ({
  ...card,
  variants: card.variants.map((v) => ({ ...v, images: v.images.slice(0, 1) })),
});

export async function listProducts(
  db: Db,
  filter: CatalogFilter = {},
  limit?: number,
): Promise<ProductCard[]> {
  return applyFilter(await loadProducts(db), filter)
    .slice(0, limit)
    .map(firstImageOnly);
}

/** The usable coupons for all products or for this one. */
async function couponsFor(db: Db, productId: number) {
  const rows = await db
    .select({
      code: discountCode.code,
      type: discountCode.discountType,
      amount: discountCode.discountAmount,
      isActive: discountCode.isActive,
      expiresAt: discountCode.expiresAt,
      limit: discountCode.limit,
      uses: discountCode.uses,
    })
    .from(discountCode)
    .where(
      and(
        // A code of one customer is not for this public page.
        isNull(discountCode.ownerId),
        or(
          eq(discountCode.allProducts, true),
          inArray(
            discountCode.id,
            db
              .select({ id: discountCodeProduct.discountCodeId })
              .from(discountCodeProduct)
              .where(eq(discountCodeProduct.productId, productId)),
          ),
        ),
      ),
    )
    .orderBy(asc(discountCode.createdAt), asc(discountCode.id));
  const now = new Date();
  return rows
    .filter((row) => isCouponUsable(row, now))
    .map(({ code, type, amount, expiresAt }) => ({
      code,
      label: `Giảm ${formatDiscount(type, amount)}`,
      // The page is static: the browser hides a code that ended since.
      expiresAt: expiresAt?.toISOString() ?? null,
    }));
}

export async function getProductBySlug(
  db: Db,
  slug: string,
): Promise<ProductDetail | null> {
  const [product] = await loadProducts(db, eq(Product.slug, slug));
  if (!product) return null;
  const { id } = product;

  const facts = await db.query.Product.findFirst({
    columns: {
      description: true,
      author: true,
      publisher: true,
      brand: true,
      gtin: true,
      updated: true,
    },
    where: eq(Product.id, id),
    with: {
      reviews: {
        columns: { id: true, rating: true, comments: true, created: true },
        orderBy: [desc(reviews.created), desc(reviews.id)],
        // Never the whole user: it has the email and the password hash.
        with: { user: { columns: { name: true, image: true } } },
      },
    },
  });
  // Deleted between the two reads.
  if (!facts) return null;

  const count = facts.reviews.length;
  return {
    ...product,
    descriptionHtml: facts.description,
    descriptionText: htmlToText(facts.description),
    author: facts.author,
    publisher: facts.publisher,
    brand: facts.brand,
    gtin: facts.gtin,
    reviews: facts.reviews.map((review) => ({
      id: review.id,
      name: review.user.name ?? "Khách hàng",
      image: review.user.image,
      rating: review.rating,
      comment: review.comments,
      createdAt: (review.created ?? new Date(0)).toISOString(),
    })),
    rating: count
      ? {
          average: getReviewAvarage(facts.reviews.map(({ rating }) => rating)),
          count,
        }
      : null,
    coupons: await couponsFor(db, id),
    updatedAt: (facts.updated ?? new Date(product.createdAt)).toISOString(),
  };
}

/** Other products of the same category. */
export async function getRelatedProducts(
  db: Db,
  product: ProductDetail,
  limit = 4,
): Promise<ProductCard[]> {
  if (!product.category) return [];
  const others = await loadProducts(
    db,
    and(
      eq(Product.categoryId, product.category.id),
      ne(Product.id, product.id),
    ),
  );
  return others.slice(0, limit).map(firstImageOnly);
}

export async function listCategories(db: Db): Promise<CategoryView[]> {
  const categories = await db
    .select({
      id: category.id,
      name: category.name,
      slug: category.slug,
      color: category.color,
      description: category.description,
      image: category.image,
    })
    .from(category)
    .orderBy(asc(category.order), asc(category.id));
  const products = await loadProducts(db);
  return categories.map((row) => ({
    ...row,
    productCount: products.filter((p) => p.category?.id === row.id).length,
  }));
}

export async function listTags(
  db: Db,
  categorySlug: string,
): Promise<string[]> {
  const products = await loadProducts(db);
  return uniqueTags(
    products
      .filter((p) => p.category?.slug === categorySlug)
      .flatMap(({ tags }) => tags),
  );
}

/**
 * For the old address of a variant. A hidden variant still finds its product,
 * if the product is on sale. Null if not.
 */
export async function findSlugByVariant(
  db: Db,
  variantId: number,
): Promise<{ slug: string } | null> {
  // The id comes from a URL. Postgres rejects a number that is not an int4.
  if (!Number.isInteger(variantId) || Math.abs(variantId) > 2147483647) {
    return null;
  }
  const [product] = await loadProducts(
    db,
    inArray(
      Product.id,
      db
        .select({ id: productVariants.productId })
        .from(productVariants)
        .where(eq(productVariants.id, variantId)),
    ),
  );
  return product ? { slug: product.slug } : null;
}

/** Names and addresses of the categories, in the order of the shop. */
export function listCategoryLinks(db: Db) {
  return db
    .select({
      name: category.name,
      slug: category.slug,
      description: category.description,
      color: category.color,
    })
    .from(category)
    .orderBy(asc(category.order), asc(category.id));
}

/** The categories that have a product on sale, in the order of the shop. */
export function listNavCategories(db: Db) {
  const withProduct = db
    .select({ id: Product.categoryId })
    .from(Product)
    .innerJoin(productVariants, eq(productVariants.productId, Product.id))
    .innerJoin(variantsImages, eq(variantsImages.variantId, productVariants.id))
    .where(
      and(
        eq(Product.hidden, false),
        isNotNull(Product.slug),
        isNotNull(Product.categoryId),
        eq(productVariants.hidden, false),
      ),
    );
  return db
    .select({ name: category.name, slug: category.slug })
    .from(category)
    .where(inArray(category.id, withProduct))
    .orderBy(asc(category.order), asc(category.id));
}

/**
 * The home page, the categories with a product on sale and those products. A
 * list page changed when its newest product changed.
 */
export async function listSitemapPages(
  db: Db,
): Promise<{ path: string; updatedAt?: Date }[]> {
  const products = await loadProducts(db);
  const categories = await listCategoryLinks(db);
  const rows = await db
    .select({ id: Product.id, updated: Product.updated })
    .from(Product);
  const updated = new Map(rows.map((row) => [row.id, row.updated]));
  const newest = (list: ProductCard[]) => {
    const times = list.flatMap(({ id }) => updated.get(id)?.getTime() ?? []);
    return times.length ? new Date(Math.max(...times)) : undefined;
  };

  return [
    { path: "/", updatedAt: newest(products) },
    { path: "/flash-sale" },
    { path: "/town", updatedAt: newest(products) },
    ...categories.flatMap(({ slug }) => {
      const inside = products.filter((p) => p.category?.slug === slug);
      return inside.length
        ? [{ path: `/categories/${slug}`, updatedAt: newest(inside) }]
        : [];
    }),
    ...products.map((product) => ({
      path: `/product/${product.slug}`,
      updatedAt: newest([product]),
    })),
  ];
}

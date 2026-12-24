import type { BannerView } from "@/lib/banner";
import { listLiveBanners } from "@/server/banner/queries";
import type { Db } from "@/server/db-types";
import { errorKind } from "@/server/orders/log-failure";
import type { CategoryView, ProductCard } from "@/server/catalog/types";

const SHELF_MIN = 2;
const SHELF_MAX = 4;

/** One row for each category with two products or more. */
export function buildShelves(
  categories: CategoryView[],
  products: ProductCard[],
) {
  return categories.flatMap((category) => {
    const inside = products.filter((p) => p.category?.id === category.id);
    return inside.length < SHELF_MIN
      ? []
      : [{ category, products: inside.slice(0, SHELF_MAX) }];
  });
}

/** The first picture of a product, of any variant. */
export const pictureOf = (product: ProductCard | undefined) =>
  product?.variants.find((variant) => variant.images.length > 0)?.images[0].url;

/**
 * What the big box shows when no banner runs: the newest product that has a
 * picture. `products` has the newest first.
 */
export function fallbackBanner(products: ProductCard[]): BannerView | null {
  const newest = products.find((product) => pictureOf(product));
  const imageUrl = pictureOf(newest);
  if (!newest || !imageUrl) return null;
  return {
    id: 0,
    kind: "text",
    title: newest.title,
    buttonLabel: "Xem ngay",
    href: `/san-pham/${newest.slug}`,
    imageUrl,
    mobileImageUrl: null,
    alt: "",
    color: "blue",
    startsAt: null,
    endsAt: null,
  };
}

/** A banner is not worth an error page: the home page shows the fallback. */
export async function readBanners(db: Db, now: Date): Promise<BannerView[]> {
  try {
    return await listLiveBanners(db, now);
  } catch (error) {
    console.error("Could not read the banners", errorKind(error));
    return [];
  }
}

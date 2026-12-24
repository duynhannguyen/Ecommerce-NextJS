import type { BannerView } from "@/lib/banner";
import { cn } from "@/lib/utils";
import type { CategoryView, ProductCard } from "@/server/catalog/types";
import BannerCarousel from "./banner-carousel";
import CategoryTiles from "./category-tiles";

const TILE_COUNT = 4;

/** By the number of tiles. With fewer tiles the banner is wider. */
const COLUMNS = [
  "md:grid-cols-1",
  "md:grid-cols-[2.55fr_1fr]",
  "md:grid-cols-[2.55fr_1fr]",
  "md:grid-cols-[2fr_1fr_1fr]",
  "md:grid-cols-[1.55fr_1fr_1fr]",
];

/** The share of 1280px that the banner takes, by the same number. */
const BANNER_WIDTHS = [1280, 900, 900, 640, 560];

/** The banner and the first categories that have a product. */
export default function Hero({
  banners,
  fallback,
  categories,
  products,
}: {
  banners: BannerView[];
  fallback: BannerView | null;
  categories: CategoryView[];
  products: ProductCard[];
}) {
  const tiles = categories
    .filter((category) => category.productCount > 0)
    .slice(0, TILE_COUNT);
  const banner = banners.length > 0 || fallback !== null;
  if (!banner && !tiles.length) return null;
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2.5 md:grid-rows-[9.5rem_9.5rem] xl:grid-rows-[11rem_11rem]",
        COLUMNS[tiles.length],
      )}
    >
      {banner && (
        // High enough on a phone for four lines of title over the controls.
        <div className="col-span-2 h-64 min-w-0 md:col-span-1 md:row-span-2 md:h-auto">
          <BannerCarousel
            banners={banners}
            fallback={fallback}
            sizes={`(max-width: 767px) 100vw, ${BANNER_WIDTHS[tiles.length]}px`}
          />
        </div>
      )}
      <CategoryTiles categories={tiles} products={products} />
    </div>
  );
}

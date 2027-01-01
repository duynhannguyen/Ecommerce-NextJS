import type {
  CategoryColor,
  CategoryRef,
  ProductCard,
} from "@/server/catalog/types";

/** The places for shops on the street. The last one is the general store. */
export const PLOT_COUNT = 8;
const GENERAL_PLOT = PLOT_COUNT - 1;

const OWN_FACADES = [
  "sach",
  "so-tay",
  "but-viet",
  "dung-cu-hoc-tap",
  "hoa-cu",
  "qua-tang",
] as const;
export type Facade = (typeof OWN_FACADES)[number] | "plain" | "general";

export type TownShop = {
  /** The slug of the category, or GENERAL_KEY. */
  key: string;
  name: string;
  color: CategoryColor;
  facade: Facade;
  /** The same products on the normal site. */
  href: string;
  plot: number;
  products: ProductCard[];
};

/** No slug has a colon, so a category cannot have the same key. */
export const GENERAL_KEY = ":general";

const facadeOf = (slug: string): Facade =>
  OWN_FACADES.find((facade) => facade === slug) ?? "plain";

/**
 * One shop for each category, in the order of the menu. A category can open
 * before its products come. What has no shop of its own is in the general store,
 * so that every product is in town.
 */
export function assignShops(
  categories: CategoryRef[],
  products: ProductCard[],
): TownShop[] {
  const all = categories.map((category) => ({
    category,
    products: products.filter((p) => p.category?.id === category.id),
  }));
  // Without a place for all, the empty ones get what the others leave.
  const full = all.filter((shop) => shop.products.length > 0);
  const empty = all.filter((shop) => shop.products.length === 0);
  const open = new Set([...full, ...empty].slice(0, GENERAL_PLOT));
  const shops = all
    .filter((shop) => open.has(shop))
    .map(
      ({ category, products }, plot): TownShop => ({
        key: category.slug,
        name: category.name,
        color: category.color,
        facade: facadeOf(category.slug),
        href: `/categories/${category.slug}`,
        plot,
        products,
      }),
    );

  const placed = new Set(shops.flatMap((shop) => shop.products));
  const rest = products.filter((product) => !placed.has(product));
  if (rest.length === 0) return shops;
  return [
    ...shops,
    {
      key: GENERAL_KEY,
      name: "Tiệm tạp hóa",
      color: "butter",
      facade: "general",
      href: "/",
      plot: GENERAL_PLOT,
      products: rest,
    },
  ];
}

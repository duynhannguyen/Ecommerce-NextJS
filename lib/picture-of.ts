import type { ProductCard } from "@/server/catalog/types";

/** The first picture of a product, of any variant. */
export const pictureOf = (product: ProductCard | undefined) =>
  product?.variants.find((variant) => variant.images.length > 0)?.images[0].url;

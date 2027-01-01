import { getImageProps } from "next/image";
import { pictureOf } from "@/lib/picture-of";
import { stockView } from "@/lib/stock";
import { lookOf } from "@/lib/town/product-look";
import type { ProductCard } from "@/server/catalog/types";

/** Small, and from our own address, so that WebGL may read it. */
export const pictureUrl = (url: string) =>
  `/_next/image?url=${encodeURIComponent(url)}&w=256&q=75`;

/** The size in a panel. It decides which file the browser takes. */
export const PRODUCT_PICTURE = { width: 112, height: 140 };
export const QUEST_PICTURE = { width: 84, height: 112 };

type Picture = {
  src: string;
  srcSet?: string;
  /** three.js asks for it in this way. Another way is another file. */
  crossOrigin?: "anonymous";
};

const inPanel = (
  urls: (string | undefined)[],
  size: typeof PRODUCT_PICTURE,
): Picture[] =>
  Array.from(new Set(urls)).flatMap((url) => {
    if (!url) return [];
    const { src, srcSet } = getImageProps({ src: url, alt: "", ...size }).props;
    return [{ src, srcSet }];
  });

/** What the shelf and the panels of these products show. */
export const shelfPictures = (products: ProductCard[]): Picture[] => [
  ...products
    .filter((product) => lookOf(product).kind === "book")
    .flatMap((product): Picture[] => {
      const cover = pictureOf(product);
      return cover
        ? [{ src: pictureUrl(cover), crossOrigin: "anonymous" }]
        : [];
    }),
  ...inPanel(
    products.flatMap(({ variants }) =>
      variants.map(({ images }) => images[0]?.url),
    ),
    PRODUCT_PICTURE,
  ),
];

/** The variant that the panel of a product opens with: one to buy, if any. */
export const firstVariant = ({ variants }: ProductCard) =>
  variants.find(({ stock }) => stockView(stock).level !== "out") ?? variants[0];

/** What the panel of a product opens with. */
export const panelPicture = (product: ProductCard) =>
  inPanel(
    [firstVariant(product).images[0]?.url ?? pictureOf(product)],
    PRODUCT_PICTURE,
  );

/** What the panel of the neighbour shows. */
export const questPicture = (item: ProductCard | undefined) =>
  inPanel([pictureOf(item)], QUEST_PICTURE);

/**
 * Loads pictures before something shows them. The browser keeps them for the
 * page for as long as somebody holds them, so the caller must let go.
 */
export function holdPictures(
  pictures: Picture[],
  // The 3D town itself comes first.
  priority: "low" | "high" = "low",
): () => void {
  let held = pictures.map(({ src, srcSet, crossOrigin }) => {
    const image = new Image();
    image.setAttribute("fetchpriority", priority);
    if (crossOrigin) image.crossOrigin = crossOrigin;
    if (srcSet) image.srcset = srcSet;
    image.src = src;
    return image;
  });
  return () => {
    held = [];
  };
}

import type { CategoryColor } from "@/server/catalog/types";

/** The surface of a category tile. Its text is ink in both themes. */
export const TILE_CLASS: Record<CategoryColor, string> = {
  butter: "bg-tile-butter text-ink",
  pink: "bg-tile-pink text-ink",
  mint: "bg-tile-mint text-ink",
  sky: "bg-tile-sky text-ink",
  yellow: "bg-tile-yellow text-ink",
};

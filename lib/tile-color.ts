import type { CategoryColor } from "@/server/catalog/types";

/** The surface of a category tile. Its text is ink in both themes. */
export const TILE_CLASS: Record<CategoryColor, string> = {
  butter: "bg-tile-butter text-ink",
  pink: "bg-tile-pink text-ink",
  mint: "bg-tile-mint text-ink",
  sky: "bg-tile-sky text-ink",
  yellow: "bg-tile-yellow text-ink",
};

/**
 * How a product picture sits on its tile. Books and notebooks are covers that
 * fill their box. Pens and tools keep their shape.
 */
export function pictureShape(
  slug: string | undefined,
): { fit: "cover"; ratio: "2/3" | "3/4" } | { fit: "contain" } {
  if (slug === "sach") return { fit: "cover", ratio: "2/3" };
  if (slug === "so-tay") return { fit: "cover", ratio: "3/4" };
  return { fit: "contain" };
}

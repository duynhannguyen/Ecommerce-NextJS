import Image from "next/image";
import Link from "next/link";
import { pictureOf } from "@/lib/home";
import { pictureShape, TILE_CLASS } from "@/lib/tile-color";
import { cn } from "@/lib/utils";
import type { CategoryView, ProductCard } from "@/server/catalog/types";

/** One link for each tile. The name is next to the picture: no alt text. */
export default function CategoryTiles({
  categories,
  products,
}: {
  categories: CategoryView[];
  /** Newest first: the picture of a category without its own. */
  products: ProductCard[];
}) {
  return categories.map((category, index) => {
    const own = category.image;
    const src =
      own ??
      pictureOf(
        products.find(
          (p) => p.category?.id === category.id && pictureOf(p) !== undefined,
        ),
      );
    const shape = own
      ? ({ fit: "cover", ratio: undefined } as const)
      : pictureShape(category.slug);
    return (
      <Link
        key={category.id}
        href={`/categories/${category.slug}`}
        data-tile
        className={cn(
          "group relative block min-h-32 overflow-hidden rounded-tile p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-bounce-out motion-safe:hover:scale-[1.02]",
          TILE_CLASS[category.color],
          SPANS[categories.length]?.[index],
        )}
      >
        <span className="relative z-10 block font-display text-lg font-bold leading-tight [overflow-wrap:anywhere]">
          {category.name}
        </span>
        {src && (
          // A share of the tile, so that it grows with the rows.
          <span
            className={cn(
              "absolute -bottom-2 right-3 h-[68%] rotate-[5deg] motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-bounce-out motion-safe:group-hover:-rotate-[4deg] motion-safe:group-hover:scale-105",
              shape.fit === "contain"
                ? "aspect-square mix-blend-multiply"
                : shape.ratio === "2/3"
                  ? "aspect-[2/3]"
                  : shape.ratio === "3/4"
                    ? "aspect-[3/4]"
                    : "aspect-square",
            )}
          >
            <Image
              src={src}
              alt=""
              fill
              sizes="120px"
              // At once, but after the banner picture.
              loading="eager"
              fetchPriority="low"
              className={
                shape.fit === "contain"
                  ? "object-contain"
                  : "rounded-cover object-cover"
              }
            />
          </span>
        )}
      </Link>
    );
  });
}

/** By the number of tiles: no cell of the grid of hero.tsx stays empty. */
const SPANS: Record<number, string[]> = {
  1: ["col-span-2 md:col-span-1 md:row-span-2"],
  3: ["", "", "col-span-2"],
};

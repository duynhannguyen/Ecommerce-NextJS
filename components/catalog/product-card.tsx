import Link from "next/link";
import { useId } from "react";
import SalePrice from "@/components/flash-sale/sale-price";
import type { ProductCard as Card } from "@/server/catalog/types";
import {
  CardButton,
  CardChoice,
  CardPicture,
  CardVariants,
} from "./card-choice";

export default function ProductCard({
  product,
  priority = false,
  eager = false,
  heading: Heading = "h2",
}: {
  product: Card;
  priority?: boolean;
  /** Loads at once, without a preload. */
  eager?: boolean;
  /** h3 under the title of a shelf. */
  heading?: "h2" | "h3";
}) {
  const nameId = useId();
  const href = `/product/${product.slug}`;

  return (
    <article className="flex min-w-0 flex-col gap-1">
      <CardChoice
        title={product.title}
        href={href}
        variants={product.variants}
      >
        <Link
          href={href}
          aria-labelledby={nameId}
          className="group flex flex-col gap-2 rounded-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <CardPicture
            category={product.category}
            priority={priority}
            eager={eager}
          />
          {/* Two lines for every name, so that prices align in a row. */}
          <Heading
            id={nameId}
            className="line-clamp-2 min-h-[2.8em] font-sans text-sm font-semibold leading-[1.4] [overflow-wrap:anywhere]"
          >
            {product.title}
          </Heading>
        </Link>
        <CardVariants />
        {/* At the bottom, also when the dots of a neighbor take two rows. */}
        <div className="mt-auto">
          <SalePrice
            price={product.price}
            offers={product.offers}
            asOf={product.asOf}
          />
          <CardButton />
        </div>
      </CardChoice>
    </article>
  );
}

import Link from "next/link";
import { useId } from "react";
import Price from "@/components/product/price";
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
}: {
  product: Card;
  priority?: boolean;
  /** Loads at once, without a preload. */
  eager?: boolean;
}) {
  const nameId = useId();
  const href = `/san-pham/${product.slug}`;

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
          <h2
            id={nameId}
            className="line-clamp-2 min-h-[2.8em] font-sans text-sm font-semibold leading-[1.4] [overflow-wrap:anywhere]"
          >
            {product.title}
          </h2>
        </Link>
        <CardVariants />
        {/* At the bottom, also when the dots of a neighbor take two rows. */}
        <div className="mt-auto">
          <Price value={product.price} />
          <CardButton />
        </div>
      </CardChoice>
    </article>
  );
}

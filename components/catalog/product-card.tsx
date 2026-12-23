import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format-price";
import type { ProductCard as Card } from "@/server/catalog/types";

export default function ProductCard({
  product,
  priority = false,
}: {
  product: Card;
  priority?: boolean;
}) {
  const image = product.variants.find((v) => v.images.length > 0)?.images[0];
  const soldOut = product.variants.every(
    ({ stock }) => stock !== null && stock <= 0,
  );
  const note = [
    product.variants.length > 1 && `${product.variants.length} phân loại`,
    soldOut && "Hết hàng",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      className="group flex w-full min-w-0 flex-col gap-3 rounded-lg py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      href={`/san-pham/${product.slug}`}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-md bg-muted">
        {image && (
          <Image
            className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            src={image.url}
            alt={product.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
            priority={priority}
          />
        )}
      </div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 font-medium">
          <h2 className="truncate">{product.title}</h2>
          <p className="truncate text-sm text-muted-foreground">{note}</p>
        </div>
        <Badge className="shrink-0 text-sm tabular-nums" variant="secondary">
          {formatPrice(product.price)}
        </Badge>
      </div>
    </Link>
  );
}

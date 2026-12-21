"use client";

import { VariantsWithProduct } from "@/lib/infer-type";
import Image from "next/image";
import Link from "next/link";
import { Badge } from "../ui/badge";
import { formatPrice } from "@/lib/format-price";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";

type ProductType = {
  variants: VariantsWithProduct[];
};

export const Products = ({ variants }: ProductType) => {
  const params = useSearchParams();
  const paramTag = params.get("tag");

  const filterByTag = useMemo(() => {
    if (paramTag && variants) {
      return variants.filter((variant) =>
        variant.variantsTags.some((tag) => tag.tag === paramTag)
      );
    }
    return variants;
  }, [paramTag, variants]);

  if (filterByTag.length === 0) {
    return (
      <section className="py-16 text-center text-muted-foreground">
        No products found for this category.
      </section>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 lg:gap-12">
      {filterByTag.map((variant, index) => {
        const imageUrl = variant.variantsImages[0]?.url;
        const query = new URLSearchParams({
          id: String(variant.id),
          productId: String(variant.productId),
          price: String(variant.product.price),
          title: variant.product.title,
          type: variant.productType,
          image: imageUrl ?? "",
        }).toString();

        return (
          <Link
            className="group flex w-full flex-col gap-3 rounded-lg py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            key={variant.id}
            href={`/products/${variant.id}?${query}`}
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-md bg-muted">
              {imageUrl ? (
                <Image
                  className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                  src={imageUrl}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  alt={variant.product.title}
                  priority={index < 3}
                  loading={index < 3 ? "eager" : "lazy"}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                  No image
                </div>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 font-medium">
                <h2 className="truncate">{variant.product.title}</h2>
                <p className="truncate text-sm text-muted-foreground">
                  {variant.productType}
                </p>
              </div>
              <Badge
                className="shrink-0 text-sm tabular-nums"
                variant="secondary"
              >
                {formatPrice(variant.product.price)}
              </Badge>
            </div>
          </Link>
        );
      })}
    </section>
  );
};

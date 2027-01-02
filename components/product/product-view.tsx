"use client";

import { Suspense, useRef, useState, type ReactNode } from "react";
import type { SaleOffer } from "@/lib/flash-sale";
import { pickVariant } from "@/lib/variant-param";
import type { CategoryRef, VariantView } from "@/server/catalog/types";
import BuyBox from "./buy-box";
import ProductGallery from "./product-gallery";
import VariantPicker, { VariantFromUrl } from "./variant-picker";

type ProductViewProps = {
  title: string;
  price: number;
  offers?: SaleOffer[];
  asOf?: string;
  category: CategoryRef | null;
  variants: VariantView[];
  coupons: { code: string; label: string; expiresAt: string | null }[];
  /** Server content above the choice of the variant. */
  header: ReactNode;
};

/** The parts of a product page that follow the chosen variant. */
export default function ProductView({
  title,
  price,
  offers,
  asOf,
  category,
  variants,
  coupons,
  header,
}: ProductViewProps) {
  // The server HTML shows the default variant.
  const [raw, setRaw] = useState<string | null>(null);
  const picture = useRef<HTMLDivElement>(null);
  const selected = pickVariant(variants, raw);
  // A variant without a picture shows the pictures of another one.
  const images = selected.images.length
    ? selected.images
    : (variants.find((v) => v.images.length > 0)?.images ?? []);

  return (
    <section className="grid gap-6 lg:grid-cols-2 lg:items-start lg:gap-12">
      <Suspense fallback={null}>
        <VariantFromUrl onChange={setRaw} />
      </Suspense>
      <div className="min-w-0">
        <ProductGallery
          title={title}
          category={category}
          variantId={selected.id}
          images={images}
          pictureRef={picture}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        {header}
        {variants.length > 1 && (
          <VariantPicker variants={variants} selected={selected} />
        )}
        <BuyBox
          variantId={selected.id}
          variantIds={variants.map(({ id }) => id)}
          initialStock={selected.stock}
          name={`${title} ${selected.label}`}
          price={price}
          offers={offers}
          asOf={asOf}
          coupons={coupons}
          picture={picture}
        />
      </div>
    </section>
  );
}

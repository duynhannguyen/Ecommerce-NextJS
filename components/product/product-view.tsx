"use client";

import { Suspense, useState, type ReactNode } from "react";
import { pickVariant } from "@/lib/variant-param";
import type { VariantView } from "@/server/catalog/types";
import BuyBox from "./buy-box";
import ProductGallery from "./product-gallery";
import VariantPicker, { VariantFromUrl } from "./variant-picker";

type ProductViewProps = {
  title: string;
  variants: VariantView[];
  coupons: { code: string; label: string; expiresAt: string | null }[];
  /** Server content above the choice of the variant. */
  header: ReactNode;
  /** Server content below the buy box. */
  children: ReactNode;
};

/** The parts of a product page that follow the chosen variant. */
export default function ProductView({
  title,
  variants,
  coupons,
  header,
  children,
}: ProductViewProps) {
  // The server HTML shows the default variant.
  const [raw, setRaw] = useState<string | null>(null);
  const selected = pickVariant(variants, raw);
  // A variant without a picture shows the pictures of another one.
  const images = selected.images.length
    ? selected.images
    : (variants.find((v) => v.images.length > 0)?.images ?? []);

  return (
    <section className="flex flex-col gap-6 lg:flex-row lg:gap-12">
      <Suspense fallback={null}>
        <VariantFromUrl onChange={setRaw} />
      </Suspense>
      <div className="min-w-0 flex-1">
        <ProductGallery key={selected.id} images={images} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {header}
        {variants.length > 1 && (
          <VariantPicker variants={variants} selected={selected} />
        )}
        <BuyBox
          variantId={selected.id}
          variantIds={variants.map(({ id }) => id)}
          initialStock={selected.stock}
          name={`${title} ${selected.label}`}
          coupons={coupons}
        />
        {children}
      </div>
    </section>
  );
}

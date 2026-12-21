"use client";

import { ProductVariantsImagesTags } from "@/lib/infer-type";
import { motion } from "framer-motion";
import { useSearchParams } from "next/navigation";

export default function ProductType({
  variants,
  defaultType,
}: {
  variants: ProductVariantsImagesTags[];
  defaultType?: string;
}) {
  const searchParams = useSearchParams();
  const selectedType =
    searchParams.get("type") ?? defaultType ?? variants[0]?.productType;

  return variants.map((variant) => {
    if (variant.productType === selectedType) {
      return (
        <motion.div
          key={variant.id}
          animate={{ y: 0, opacity: 1 }}
          initial={{ opacity: 0, y: 6 }}
          className="font-medium text-secondary-foreground"
        >
          {selectedType}
        </motion.div>
      );
    }
    return null;
  });
}

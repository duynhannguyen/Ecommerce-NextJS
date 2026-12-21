"use client";

import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";

export default function ProductPick({
  id,
  color,
  productType,
  title,
  price,
  productId,
  image,
  defaultType,
}: {
  id: number;
  color: string;
  productType: string;
  title: string;
  price: number;
  productId: number;
  image: string;
  defaultType?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedColor = searchParams.get("type") ?? defaultType ?? productType;
  const isSelected = selectedColor === productType;
  const query = new URLSearchParams({
    id: String(id),
    productId: String(productId),
    price: String(price),
    title,
    type: productType,
    image: image ?? "",
  }).toString();

  return (
    <button
      type="button"
      aria-label={`Select color ${productType}`}
      aria-pressed={isSelected}
      style={{ background: color }}
      className={cn(
        "h-8 w-8 rounded-full border border-border transition-opacity duration-200 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        isSelected ? "opacity-100 ring-2 ring-primary ring-offset-2" : "opacity-60"
      )}
      onClick={() => router.push(`/products/${id}?${query}`, { scroll: false })}
    />
  );
}

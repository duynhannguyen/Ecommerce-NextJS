"use client";

import {
  Carousel,
  CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { ProductVariantsImagesTags } from "@/lib/infer-type";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export function ProductShowCase({
  variants,
  defaultType,
}: {
  variants: ProductVariantsImagesTags[];
  defaultType?: string;
}) {
  const [api, setApi] = useState<CarouselApi>();
  const [activeThumbnail, setActiveThumbnail] = useState([0]);
  const searchParams = useSearchParams();
  const selectedColor =
    searchParams.get("type") ?? defaultType ?? variants[0]?.productType;

  const activeVariant =
    variants.find((variant) => variant.productType === selectedColor) ??
    variants[0];
  const images = activeVariant?.variantsImages ?? [];

  const updatePreview = (index: number) => {
    api?.scrollTo(index);
  };

  useEffect(() => {
    if (!api) return;
    const onSlidesInView = (e: CarouselApi) => {
      if (e) setActiveThumbnail(e.slidesInView());
    };
    api.on("slidesInView", onSlidesInView);
    return () => {
      api.off("slidesInView", onSlidesInView);
    };
  }, [api]);

  if (images.length === 0) {
    return (
      <div className="flex aspect-video w-full items-center justify-center rounded-md bg-muted text-sm text-muted-foreground">
        No product images available
      </div>
    );
  }

  return (
    <Carousel setApi={setApi} opts={{ loop: true }}>
      <CarouselContent>
        {images.map((img, index) => (
          <CarouselItem key={img.url}>
            <div className="relative aspect-video w-full overflow-hidden rounded-md bg-muted/40">
              <Image
                priority={index === 0}
                loading={index === 0 ? "eager" : "lazy"}
                className="object-contain"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                alt={img.name}
                src={img.url}
              />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <div className="flex gap-3 overflow-x-auto py-2">
        {images.map((img, index) => (
          <button
            type="button"
            key={img.url}
            onClick={() => updatePreview(index)}
            aria-label={`View image ${index + 1}: ${img.name}`}
            aria-current={index === activeThumbnail[0] ? "true" : undefined}
            className={cn(
              "relative h-12 w-[72px] shrink-0 overflow-hidden rounded-md border-2 transition-opacity duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              index === activeThumbnail[0]
                ? "border-primary opacity-100"
                : "border-transparent opacity-70 hover:opacity-100"
            )}
          >
            <Image
              className="object-cover"
              fill
              sizes="72px"
              alt={img.name}
              src={img.url}
            />
          </button>
        ))}
      </div>
    </Carousel>
  );
}

"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import {
  Carousel,
  CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { cn } from "@/lib/utils";
import type { VariantView } from "@/server/catalog/types";

export default function ProductGallery({
  images,
}: {
  images: VariantView["images"];
}) {
  const [api, setApi] = useState<CarouselApi>();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setActive(api.selectedScrollSnap());
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  if (images.length === 0) {
    return <div className="aspect-video w-full rounded-md bg-muted" />;
  }

  return (
    <Carousel setApi={setApi} opts={{ loop: true }}>
      <CarouselContent>
        {images.map((image, index) => (
          <CarouselItem key={image.url}>
            <div className="relative aspect-video w-full overflow-hidden rounded-md bg-muted/40">
              <Image
                priority={index === 0}
                className="object-contain"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                alt={image.alt}
                src={image.url}
              />
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      {images.length > 1 && (
        <div className="flex gap-3 overflow-x-auto p-1 py-2 [scrollbar-width:thin]">
          {images.map((image, index) => (
            <button
              type="button"
              key={image.url}
              onClick={() => api?.scrollTo(index)}
              aria-label={`Xem ảnh ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
              className={cn(
                "relative h-12 w-[72px] shrink-0 overflow-hidden rounded-md border-2 transition-opacity duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                index === active
                  ? "border-primary opacity-100"
                  : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              <Image
                className="object-cover"
                fill
                sizes="72px"
                alt=""
                src={image.url}
              />
            </button>
          ))}
        </div>
      )}
    </Carousel>
  );
}

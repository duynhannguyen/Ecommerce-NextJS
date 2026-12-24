"use client";

import Image from "next/image";
import { useRef, useState, type RefObject } from "react";
import { pictureShape } from "@/lib/tile-color";
import { cn } from "@/lib/utils";
import type { CategoryRef, VariantView } from "@/server/catalog/types";
import CoverImage from "./cover-image";

/** The share of the tile width that a picture takes. */
const sizesFor = (part: number) =>
  [
    `(min-width: 1408px) ${Math.round(608 * part)}px`,
    `(min-width: 1024px) calc((50vw - 96px) * ${part})`,
    `(min-width: 640px) ${Math.round(552 * part)}px`,
    `calc((100vw - 56px) * ${part})`,
  ].join(", ");

/** A shorter movement of a finger is a tap. */
const SWIPE = 40;

/**
 * One picture on the tile and, for two or more, the small ones below. There are
 * no hidden slides, so nothing off screen is in the tab order.
 */
export default function ProductGallery({
  title,
  category,
  variantId,
  images,
  pictureRef,
}: {
  title: string;
  category: CategoryRef | null;
  variantId: number;
  images: VariantView["images"];
  /** Around the tile: the flying picture starts here. */
  pictureRef: RefObject<HTMLDivElement>;
}) {
  const [choice, setChoice] = useState({ variantId, index: 0 });
  // A new variant starts at its first picture.
  const index = choice.variantId === variantId ? choice.index : 0;
  const image = images[index] ?? images[0];
  // The first picture shows at once; every later one fades in.
  const [first] = useState(image?.url);
  const [changed, setChanged] = useState(false);
  if (!changed && image?.url !== first) setChanged(true);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const shape = pictureShape(category?.slug);
  const part = shape.fit === "contain" ? 1 : shape.ratio === "3/4" ? 0.75 : 0.67;
  const show = (next: number) =>
    setChoice({
      variantId,
      index: (next + images.length) % images.length,
    });

  return (
    <div className="mx-auto w-full max-w-xl lg:max-w-none">
      <div
        ref={pictureRef}
        onTouchStart={(event) => {
          // A second finger makes it a zoom.
          const { clientX: x, clientY: y } = event.touches[0];
          touch.current = event.touches.length > 1 ? null : { x, y };
        }}
        onTouchEnd={(event) => {
          const from = touch.current;
          touch.current = null;
          if (!from || images.length < 2) return;
          const moved = event.changedTouches[0].clientX - from.x;
          const down = event.changedTouches[0].clientY - from.y;
          // A scroll of the page drifts to the side.
          if (Math.abs(moved) > SWIPE && Math.abs(moved) > Math.abs(down)) {
            show(moved < 0 ? index + 1 : index - 1);
          }
        }}
      >
        <CoverImage
          {...shape}
          src={image?.url}
          alt={image?.alt ?? title}
          color={category?.color ?? "butter"}
          priority={!changed}
          sizes={sizesFor(part)}
          fade={changed}
        />
      </div>
      {images.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-1 [scrollbar-width:thin]">
          {images.map(({ url }, at) => (
            <button
              type="button"
              key={url}
              onClick={() => show(at)}
              aria-label={`Xem ảnh ${at + 1}`}
              aria-current={at === index ? "true" : undefined}
              className={cn(
                "relative h-14 w-14 shrink-0 overflow-hidden rounded-cover border-2 bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                at === index ? "border-primary" : "border-transparent",
              )}
            >
              <Image
                src={url}
                alt=""
                fill
                sizes="56px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

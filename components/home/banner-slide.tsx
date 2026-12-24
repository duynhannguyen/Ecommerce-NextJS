"use client";

import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { BannerView } from "@/lib/banner";
import { BANNER_STYLES } from "@/lib/banner-styles";
import { cn } from "@/lib/utils";

/** The box of a banner with four tiles: 560px on a desktop, the screen below. */
const SIZES = "(max-width: 767px) 100vw, 560px";

/**
 * One banner. It fills its parent, which gives the size. With `view` it is a
 * preview: that picture, at any screen width, and no link.
 */
export default function BannerSlide({
  banner,
  priority = false,
  heading: Heading = "h2",
  view,
  sizes = SIZES,
}: {
  banner: BannerView;
  priority?: boolean;
  heading?: "h2" | "h3" | "p";
  view?: "desktop" | "mobile";
  sizes?: string;
}) {
  const [broken, setBroken] = useState<string>();
  const style = BANNER_STYLES[banner.color];
  const isImage = banner.kind === "image";
  const mobile = isImage ? banner.mobileImageUrl : null;
  const src = view === "mobile" && mobile ? mobile : banner.imageUrl;
  // A screen picks between the two pictures. A preview has one already.
  const mobileSource = !view && mobile ? mobile : null;
  const loading = {
    loading: priority ? "eager" : "lazy",
    // The other slides are out of sight: they wait.
    fetchPriority: priority ? "high" : "low",
  } as const;

  let picture: ReactNode = null;
  if (src && src !== broken) {
    const image = (
      <Image
        key={src}
        src={src}
        alt={banner.alt}
        {...(isImage
          ? { fill: true, sizes }
          : // It takes less than half of the box.
            {
              width: 320,
              height: 320,
              sizes: "(max-width: 767px) 40vw, 260px",
            })}
        data-banner-picture={isImage ? undefined : ""}
        // Not `priority`: it would preload this picture for a phone too.
        {...loading}
        onError={() => setBroken(src)}
        className={
          isImage
            ? "object-cover"
            : // Real text is next to it, so it keeps its own shape.
              "absolute -bottom-[3%] right-[4%] h-[52%] w-auto max-w-[48%] rotate-[7deg] rounded-cover object-cover"
        }
      />
    );
    picture = mobileSource ? (
      <picture>
        <source
          media="(max-width: 767px)"
          srcSet={
            getImageProps({
              src: mobileSource,
              alt: "",
              fill: true,
              sizes: "100vw",
            }).props.srcSet
          }
          sizes="100vw"
        />
        {image}
      </picture>
    ) : (
      image
    );
  }

  const content = isImage ? (
    <>
      {picture}
      {!picture && (
        <span className="absolute inset-0 flex items-center justify-center p-6 text-center font-display text-xl font-bold [overflow-wrap:anywhere]">
          {banner.alt || (view && "Chưa có ảnh")}
        </span>
      )}
    </>
  ) : (
    <>
      <span
        data-banner-text
        className="relative z-10 flex flex-col items-start gap-3 p-[clamp(1rem,5cqi,1.75rem)]">
        <Heading className="line-clamp-4 font-display text-[clamp(1.5rem,8cqi,2.5rem)] font-extrabold leading-[1.1] [overflow-wrap:anywhere]">
          {banner.title || (view && "Tiêu đề")}
        </Heading>
        <span
          className={cn(
            "max-w-[55%] rounded-full px-4 py-2 text-sm font-bold [overflow-wrap:anywhere]",
            style.pill,
          )}
        >
          {banner.buttonLabel || (view && "Chữ trên nút")}
        </span>
      </span>
      {picture}
    </>
  );

  const box = cn(
    "relative block h-full w-full overflow-hidden rounded-tile [container-type:inline-size]",
    style.surface,
  );
  return view ? (
    <div className={box}>{content}</div>
  ) : (
    <Link
      href={banner.href}
      // Inside the box: the parent can clip an outline around it.
      className={cn(
        box,
        "focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current",
      )}
    >
      {content}
    </Link>
  );
}

"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { TILE_CLASS } from "@/lib/tile-color";
import { cn } from "@/lib/utils";
import type { CategoryColor } from "@/server/catalog/types";

/**
 * A product picture on a white tile. The tile is white in both themes, so that
 * the white of a "contain" picture can blend into it.
 */
export default function CoverImage({
  src,
  alt,
  fit,
  ratio = "2/3",
  color,
  priority = false,
  eager = false,
  sizes,
  fade = false,
  children,
}: {
  /** Undefined: the variant has no picture. */
  src?: string;
  alt: string;
  fit: "cover" | "contain";
  /** The shape of a "cover" picture. */
  ratio?: "2/3" | "3/4";
  color: CategoryColor;
  priority?: boolean;
  eager?: boolean;
  sizes: string;
  /** For a picture that replaces another one. The first one shows at once. */
  fade?: boolean;
  /** Labels on top of the tile. */
  children?: ReactNode;
}) {
  const [broken, setBroken] = useState<string>();
  // The last picture that arrived. It stays until the next one is there.
  const [ready, setReady] = useState(src);
  const waiting = src !== ready;
  const picture = cn(
    "transition-transform [transition-duration:450ms] ease-bounce-out motion-safe:[@media(hover:hover)]:group-hover:-rotate-[5deg] motion-safe:[@media(hover:hover)]:group-hover:scale-[1.07]",
    fit === "cover"
      ? "rounded-cover object-cover"
      : "object-contain mix-blend-multiply",
  );
  const shown = Boolean(src && src !== broken);
  return (
    <span
      className={cn(
        "relative flex aspect-square w-full items-center justify-center rounded-tile p-3",
        // White shows the true colours of a picture. The colour of the
        // category is for a tile without one. The ring is the edge on a white
        // page.
        shown
          ? "bg-white text-ink ring-1 ring-inset ring-border"
          : TILE_CLASS[color],
      )}
    >
      {src && shown ? (
        <span
          className={cn(
            "relative block h-full",
            fit === "contain" && "w-full",
            fit === "cover" &&
              (ratio === "3/4" ? "aspect-[3/4]" : "aspect-[2/3]"),
          )}
        >
          {waiting && ready && ready !== broken && (
            <Image
              key={ready}
              src={ready}
              alt=""
              fill
              sizes={sizes}
              className={picture}
            />
          )}
          {/* The transform is on the picture: on a parent it would stop the
              blend with the tile. */}
          <Image
            key={src}
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            priority={priority}
            loading={eager && !priority ? "eager" : undefined}
            onLoad={() => setReady(src)}
            onError={() => setBroken(src)}
            className={cn(
              picture,
              waiting && ready && "opacity-0",
              !waiting &&
                fade &&
                "motion-safe:animate-in motion-safe:fade-in motion-safe:[animation-duration:220ms]",
            )}
          />
        </span>
      ) : (
        <span className="line-clamp-4 text-center text-sm font-semibold [overflow-wrap:anywhere]">
          {alt}
        </span>
      )}
      {children}
    </span>
  );
}

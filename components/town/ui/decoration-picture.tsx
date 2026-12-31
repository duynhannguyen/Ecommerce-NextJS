"use client";

import type { Decoration } from "@/lib/town/decorations";
import { WALL_PAPER } from "../models/decorations";
import { useThumbnails } from "./thumbnails";

/** The name is always beside it, so this has no text of its own. */
export default function DecorationPicture({ item }: { item: Decoration }) {
  const picture = useThumbnails()[item.id];
  return (
    <span
      aria-hidden="true"
      className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-cover bg-tile-sky"
      style={
        item.kind === "paint"
          ? { backgroundColor: WALL_PAPER[item.id] }
          : undefined
      }
    >
      {picture && (
        // A data URL of this page: nothing for next/image to make smaller.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={picture} alt="" width={80} height={80} />
      )}
    </span>
  );
}

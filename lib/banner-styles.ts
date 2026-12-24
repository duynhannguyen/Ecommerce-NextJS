// Apart from lib/banner.ts: the slide runs in the browser and needs no Zod.
import type { BannerColor } from "./banner";

const ON_DARK = { pill: "bg-sun text-sun-foreground" };
const ON_LIGHT = { pill: "bg-ink text-ink-foreground" };

/** `pairs` are the [text, surface] tokens of the classes, for the contrast test. */
export const BANNER_STYLES: Record<
  BannerColor,
  { surface: string; pill: string; pairs: [string, string][] }
> = {
  blue: {
    surface: "bg-brand text-ink-foreground",
    ...ON_DARK,
    pairs: [["ink-foreground", "brand"], ["sun-foreground", "sun"]],
  },
  ink: {
    surface: "bg-ink text-ink-foreground",
    ...ON_DARK,
    pairs: [["ink-foreground", "ink"], ["sun-foreground", "sun"]],
  },
  pink: {
    surface: "bg-tile-pink text-ink",
    ...ON_LIGHT,
    pairs: [["ink", "tile-pink"], ["ink-foreground", "ink"]],
  },
  mint: {
    surface: "bg-tile-mint text-ink",
    ...ON_LIGHT,
    pairs: [["ink", "tile-mint"], ["ink-foreground", "ink"]],
  },
  yellow: {
    surface: "bg-tile-yellow text-ink",
    ...ON_LIGHT,
    pairs: [["ink", "tile-yellow"], ["ink-foreground", "ink"]],
  },
};

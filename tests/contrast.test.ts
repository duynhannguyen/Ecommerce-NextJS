import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { BANNER_STYLES } from "@/lib/banner";

const CSS = readFileSync(
  fileURLToPath(new URL("../app/globals.css", import.meta.url)),
  "utf8",
);

/** The custom properties of one theme block, for example `.dark`. */
function tokens(selector: ":root" | ".dark") {
  const start = CSS.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in globals.css`);
  const block = CSS.slice(start, CSS.indexOf("}", start));
  return new Map(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]),
  );
}

/** Reads `#rrggbb` or the Tailwind form `224 71.4% 4.1%`. */
function rgb(value: string): number[] {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16) / 255);
  }
  const hsl = value.match(/^([\d.]+) ([\d.]+)% ([\d.]+)%$/);
  if (!hsl) throw new Error(`Not a color: "${value}"`);
  const [h, s, l] = [+hsl[1], +hsl[2] / 100, +hsl[3] / 100];
  return [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
}

function luminance(channels: number[]) {
  const [r, g, b] = channels.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [low, high] = [luminance(rgb(a)), luminance(rgb(b))].sort(
    (x, y) => x - y,
  );
  return (high + 0.05) / (low + 0.05);
}

const TILES = ["yellow", "pink", "mint", "sky", "butter"];

/** [text, surface] */
const TEXT_PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["foreground", "card"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["muted-foreground", "background"],
  ["muted-foreground", "card"],
  ["muted-foreground", "muted"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
  ["sun-foreground", "sun"],
  ["ink-foreground", "ink"],
  ["success-foreground", "success"],
  ["warning-foreground", "warning"],
  // Tokens that the pages also use as text colors.
  ...["primary", "destructive", "sale", "success", "warning"].flatMap(
    (name): [string, string][] => [
      [name, "background"],
      [name, "card"],
    ],
  ),
  ...TILES.map((tile): [string, string] => ["ink", `tile-${tile}`]),
  // The text and the button of each banner color.
  ...Object.values(BANNER_STYLES).flatMap(({ pairs }) => pairs),
];

/** Focus rings and field borders. */
const EDGE_PAIRS: [string, string][] = [
  ["ring", "background"],
  ["ring", "card"],
  ["input", "background"],
  ["input", "card"],
  ...[1, 2, 3, 4, 5].map((n): [string, string] => [`chart-${n}`, "card"]),
];

describe.each([":root", ".dark"] as const)("màu trong %s", (theme) => {
  const values = tokens(theme);
  const get = (name: string) => {
    const value = values.get(name);
    if (!value) throw new Error(`Missing --${name} in ${theme}`);
    return value.trim();
  };

  test.each(TEXT_PAIRS)("chữ %s trên %s đạt 4.5:1", (text, surface) => {
    expect(contrast(get(text), get(surface))).toBeGreaterThanOrEqual(4.5);
  });

  test.each(EDGE_PAIRS)("viền %s trên %s đạt 3:1", (edge, surface) => {
    expect(contrast(get(edge), get(surface))).toBeGreaterThanOrEqual(3);
  });
});

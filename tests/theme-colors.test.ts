import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

/** The files that may name a color: it is data or a picture, not a theme. */
const ALLOWED = new Set([
  "app/opengraph-image.tsx",
  // The first value of the color field of a variant, saved in the database.
  "app/dashboard/products/product-variants.tsx",
]);

const RAW_COLOR =
  /(?<![\w-])(bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|accent|shadow|divide)-(red|yellow|blue|green|teal|gray|slate|zinc|neutral|stone|orange|amber|lime|emerald|cyan|sky|indigo|violet|purple|fuchsia|pink|rose)-\d|#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi;

test("trang và component chỉ dùng token màu", () => {
  const found = ["app", "components"]
    .flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" }).map((file) =>
        join(dir, file).replaceAll("\\", "/"),
      ),
    )
    .filter((file) => /\.tsx?$/.test(file) && !ALLOWED.has(file))
    .flatMap((file) =>
      Array.from(
        // "&#8363;" is a character, not a color.
        readFileSync(file, "utf8").replace(/&#\d+;/g, "").matchAll(RAW_COLOR),
        (match) => `${file}: ${match[0]}`,
      ),
    );
  expect(found).toEqual([]);
});

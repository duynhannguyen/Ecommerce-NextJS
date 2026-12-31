// Runs after `next build`. The 3D town may be large, but only on its own page.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const MAX_KB = 350;
const read = (file) => readFileSync(join(".next", file));
const manifest = (name) => JSON.parse(read(name));

const loadable = Object.entries(manifest("react-loadable-manifest.json"));
const town = loadable.find(([key]) => key.endsWith("./town-game"));
if (!town) {
  console.error("Town size: no entry for town-game in react-loadable-manifest");
  process.exit(1);
}
const { pages } = manifest("app-build-manifest.json");
// What the page loads anyway is not part of the town.
const shared = new Set(pages["/town/page"]);
const files = town[1].files.filter(
  (file) => file.endsWith(".js") && !shared.has(file),
);
const kb = files.reduce((sum, f) => sum + gzipSync(read(f)).length, 0) / 1024;

const heavy = ["/page", "/product/[slug]/page", "/town/page"].filter((page) =>
  pages[page].some(
    (file) => file.endsWith(".js") && read(file).includes("WebGLRenderer"),
  ),
);

console.log(`Town size: ${kb.toFixed(0)} KB gzip (limit ${MAX_KB}).`);
if (heavy.length > 0) {
  console.error(`three.js is in the first load of: ${heavy.join(", ")}`);
  process.exit(1);
}
if (kb > MAX_KB) process.exit(1);

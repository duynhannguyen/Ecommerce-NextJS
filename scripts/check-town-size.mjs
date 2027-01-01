// Runs after `next build`. The 3D town may be large, but only on its own page.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const MAX_KB = 350;
/** The inside of all shops. It loads after the street. */
const MAX_ROOMS_KB = 40;
const read = (file) => readFileSync(join(".next", file));
const manifest = (name) => JSON.parse(read(name));

const loadable = Object.entries(manifest("react-loadable-manifest.json"));
const { pages } = manifest("app-build-manifest.json");
/** The size of a 3D view, without what its page loads anyway. */
function sizeOf(view, page) {
  const entry = loadable.find(([key]) => key.endsWith(view));
  if (!entry) {
    console.error(`Town size: no entry for ${view} in react-loadable-manifest`);
    process.exit(1);
  }
  const shared = new Set(pages[page]);
  const files = entry[1].files.filter(
    (file) => file.endsWith(".js") && !shared.has(file),
  );
  return files.reduce((sum, f) => sum + gzipSync(read(f)).length, 0) / 1024;
}
const kb = Math.max(
  sizeOf("./town-game", "/town/page"),
  sizeOf("./room-game", "/rooms/[code]/page"),
);

const heavy = [
  "/page",
  "/product/[slug]/page",
  "/town/page",
  "/rooms/[code]/page",
].filter((page) =>
  pages[page].some(
    (file) => file.endsWith(".js") && read(file).includes("WebGLRenderer"),
  ),
);

const rooms = sizeOf("./shop-room", "/town/page");

console.log(`Town size: ${kb.toFixed(0)} KB gzip (limit ${MAX_KB}).`);
console.log(`Shop rooms: ${rooms.toFixed(0)} KB gzip (limit ${MAX_ROOMS_KB}).`);
if (heavy.length > 0) {
  console.error(`three.js is in the first load of: ${heavy.join(", ")}`);
  process.exit(1);
}
if (kb > MAX_KB || rooms > MAX_ROOMS_KB) process.exit(1);

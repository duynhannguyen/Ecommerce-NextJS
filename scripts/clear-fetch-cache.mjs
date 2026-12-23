// Runs before `next build`. The build keeps .next/cache for speed, and Vercel
// restores it. The fetch results in it are old database rows: the new pages
// could show a hidden product or an old price.
import { rmSync } from "node:fs";

rmSync(".next/cache/fetch-cache", { recursive: true, force: true });

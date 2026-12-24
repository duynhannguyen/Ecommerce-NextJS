// Runs after `next build`. Next.js 14 turns an inline handler in
// `export const x = adminAction.action(async ...)` into an endpoint named
// $$ACTION_n. A guest can call it, and it skips the schema and the role check.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = ".next/server";
const hidden = readdirSync(dir, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".js"))
  .filter((file) =>
    /=>\s*[\w$]+\.\$\$ACTION_\d+/.test(readFileSync(join(dir, file), "utf8"))
  );

if (hidden.length > 0) {
  console.error("Hidden server action endpoints in:");
  for (const file of hidden) console.error(`  ${file}`);
  console.error('Use "const x = ...; export { x };" in the "use server" file.');
  process.exit(1);
}
console.log("Server actions: no hidden endpoints.");

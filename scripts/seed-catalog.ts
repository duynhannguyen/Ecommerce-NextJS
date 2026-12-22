// Preview: npm run catalog:seed. Write: add "-- --apply".
// Needs MIGRATE_URL in the environment, and migration 0018.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/server/schema";
import { fail } from "./lib/guard";
import { readSeedConfig, seedCatalog } from "./lib/seed-catalog";

async function main() {
  const { url, host, apply } = readSeedConfig(
    process.argv.slice(2),
    process.env,
  );
  console.log(`Host: ${host} | Chế độ: ${apply ? "apply" : "preview"}`);
  const db = drizzle(neon(url), { schema });
  await seedCatalog({ db, print: console.log }, { apply });
}

main().catch(fail);

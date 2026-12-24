// Preview: npm run orders:migrate-old. Write: add "-- --apply".
// Needs MIGRATE_URL and STRIPE_SECRET_KEY in the environment.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { stripePort } from "@/server/orders/stripe-port";
import * as schema from "@/server/schema";
import { fail } from "./lib/guard";
import { migrateOldOrders, readMigrateConfig } from "./lib/migrate-old-orders";

async function main() {
  const { url, host, apply, keyMode } = readMigrateConfig(
    process.argv.slice(2),
    process.env,
  );
  console.log(
    `Host: ${host} | Chế độ: ${apply ? "apply" : "preview"} | Stripe key: ${keyMode}`,
  );
  const db = drizzle(neon(url), { schema });
  await migrateOldOrders(
    { db, stripe: stripePort, print: console.log },
    { apply },
  );
}

main().catch(fail);

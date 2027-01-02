// npm run stock:race, with POSTGRES_URL of a dev database in the environment.
// Refuses the database that .env names. Stripe is faked.
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/server/schema";
import { runTx } from "@/server/tx";
import { fakeStripe } from "@/tests/helpers/fake-stripe";
import { fail } from "./lib/guard";
import { raceLastItem, readRaceConfig } from "./lib/race-last-item";

async function main() {
  const envFile = existsSync(".env") ? readFileSync(".env", "utf8") : null;
  const { url, host, slots } = readRaceConfig(
    process.argv.slice(2),
    process.env,
    envFile,
  );
  console.log(`Host: ${host}`);
  // runTx reads POSTGRES_URL itself: the same value that was just checked.
  const passed = await raceLastItem(
    {
      db: drizzle(neon(url), { schema }),
      tx: runTx,
      stripe: fakeStripe(),
      now: () => new Date(),
    },
    { runId: randomUUID().slice(0, 8), print: console.log, slots },
  );
  if (!passed) process.exitCode = 1;
}

main().catch(fail);

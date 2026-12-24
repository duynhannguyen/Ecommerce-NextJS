// npm run redirects:check -- <url> [file]. Only reads.
// Without a file, the ids come from the database that MIGRATE_URL names.
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/server/schema";
import {
  checkRedirects,
  listTargets,
  parseIdFile,
  readCheckArgs,
} from "./lib/check-redirects";
import { fail, neonHost, Refusal } from "./lib/guard";

async function targetsFromDatabase() {
  const url = process.env.MIGRATE_URL;
  if (!url) throw new Refusal("Thiếu biến MIGRATE_URL, hoặc đưa vào file id.");
  console.log(`Host: ${neonHost(url, "MIGRATE_URL")}`);
  return listTargets(drizzle(neon(url), { schema }));
}

async function main() {
  const { base, file } = readCheckArgs(process.argv.slice(2));
  const targets = file
    ? parseIdFile(readFileSync(file, "utf8"))
    : await targetsFromDatabase();
  if (!(await checkRedirects(base, targets, console.log))) {
    process.exitCode = 1;
  }
}

main().catch(fail);

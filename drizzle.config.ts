import { defineConfig } from "drizzle-kit";
import * as dotenv from "dotenv";
dotenv.config({
  path: ".env.local",
});

// These commands only read local files. Any other command opens the database,
// so it needs an explicit MIGRATE_URL and never falls back to POSTGRES_URL.
const offline = ["generate", "check", "up", "drop"].some((command) =>
  process.argv.includes(command)
);
if (!offline && !process.env.MIGRATE_URL) {
  throw new Error("Đặt MIGRATE_URL rõ ràng trước khi migrate");
}

// .env.local can name the database, so show which one gets the change.
if (!offline) {
  let host = "";
  try {
    host = new URL(process.env.MIGRATE_URL!).hostname;
  } catch {
    // Reported below: the error of URL() holds the value, with its password.
  }
  if (!host) throw new Error("MIGRATE_URL không phải URL database hợp lệ.");
  console.log(`Migrate host: ${host}`);
}

export default defineConfig({
  schema: "./server/schema.ts",
  out: "./server/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.MIGRATE_URL ?? "",
  },
});

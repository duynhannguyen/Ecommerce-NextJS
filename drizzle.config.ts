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

export default defineConfig({
  schema: "./server/schema.ts",
  out: "./server/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.MIGRATE_URL ?? "",
  },
});

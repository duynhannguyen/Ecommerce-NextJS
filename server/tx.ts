import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { RunTx } from "./db-types";
import * as schema from "./schema";

/** neon-http has no transactions, so each one opens its own Pool. */
export const runTx: RunTx = async (fn) => {
  const pool = new Pool({ connectionString: process.env.POSTGRES_URL });
  try {
    return await drizzle(pool, { schema }).transaction(fn);
  } finally {
    await pool.end();
  }
};

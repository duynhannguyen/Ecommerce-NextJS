import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import type { RunTx } from "./db-types";
import * as schema from "./schema";

/** neon-http has no transactions, so each one opens its own Pool. */
export const runTx: RunTx = async (fn) => {
  const pool = new Pool({ connectionString: process.env.POSTGRES_URL });
  // The failed query already rejects. Without a listener Node would exit.
  pool.on("connect", (client) => client.on("error", () => {}));
  // A released client passes its socket errors to the Pool.
  pool.on("error", () => {});
  try {
    // Our own client: after a failed "begin" Drizzle does not release one.
    const client = await pool.connect();
    try {
      return await drizzle(client, { schema }).transaction(fn);
    } finally {
      client.release(true);
    }
  } finally {
    await pool.end();
  }
};

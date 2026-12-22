import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db, RunTx } from "@/server/db-types";
import * as schema from "@/server/schema";

const migrationsFolder = fileURLToPath(
  new URL("../../server/migrations", import.meta.url)
);

/** In-memory Postgres with every migration applied. */
export async function createTestDb(): Promise<{
  db: Db;
  tx: RunTx;
  close(): Promise<void>;
}> {
  const client = new PGlite({ extensions: { unaccent, pg_trgm } });
  await client.exec(
    "CREATE EXTENSION IF NOT EXISTS unaccent; CREATE EXTENSION IF NOT EXISTS pg_trgm;"
  );
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder });
  return {
    db,
    tx: (fn) => db.transaction(fn),
    close: () => client.close(),
  };
}

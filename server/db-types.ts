import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

// Driver independent: the app and the PGlite test database both fit.
export type Db = PgDatabase<
  any,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;
export type RunTx = <T>(fn: (tx: Db) => Promise<T>) => Promise<T>;

import "server-only";
import { gte, sql } from "drizzle-orm";
import type { VisitRow } from "@/lib/town/visit";
import type { Db } from "../db-types";
import { townVisits } from "../schema";

/** A report can be this much ahead of the clock of the server. */
const SLACK_SECONDS = 60;

/**
 * Saves the latest numbers of a stay. The browser counts them, so they never go
 * down and never go past the time since the first report.
 */
export async function saveVisit(
  db: Db,
  input: { id: string; seconds: number; added: number; userId: string | null },
  now: Date,
): Promise<void> {
  const { id, seconds, added, userId } = input;
  const passed = sql`extract(epoch from ${now.toISOString()}::timestamptz - ${townVisits.startedAt})::int`;
  await db
    .insert(townVisits)
    .values({
      id,
      userId,
      startedAt: now,
      seconds: Math.min(seconds, SLACK_SECONDS),
      added,
    })
    .onConflictDoUpdate({
      target: townVisits.id,
      set: {
        userId: sql`coalesce(${townVisits.userId}, excluded."userId")`,
        seconds: sql`greatest(${townVisits.seconds}, least(${seconds}::int, ${passed} + ${SLACK_SECONDS}::int))`,
        added: sql`greatest(${townVisits.added}, excluded."added")`,
      },
      // The stay of a customer belongs to that customer.
      setWhere: sql`${townVisits.userId} is null or ${townVisits.userId} = excluded."userId"`,
    });
}

export const listVisits = (db: Db, since: Date): Promise<VisitRow[]> =>
  db
    .select({
      userId: townVisits.userId,
      startedAt: townVisits.startedAt,
      seconds: townVisits.seconds,
      added: townVisits.added,
    })
    .from(townVisits)
    .where(gte(townVisits.startedAt, since));

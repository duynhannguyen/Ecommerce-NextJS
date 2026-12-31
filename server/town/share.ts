import "server-only";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { parseLook, type Look } from "@/lib/town/character";
import { cleanLayout, type Layout } from "@/lib/town/home";
import { shownThings, type ShownThings } from "@/lib/town/show";
import type { Db } from "../db-types";
import { decorationsOwned, townProfiles, users } from "../schema";
import { listBought } from "./bought";

/** What a stranger with the link gets. Add nothing here without a thought. */
export type SharedRoom = {
  /** Null: the owner did not want to show it. */
  name: string | null;
  look: Look;
  layout: Omit<Layout, "hidden">;
  shown: ShownThings;
};

/** Nobody can guess it: 96 random bits. */
const newCode = () => randomBytes(12).toString("base64url");

export async function setShare(
  db: Db,
  userId: string,
  {
    on,
    showName,
    showBought,
  }: { on: boolean; showName: boolean; showBought: boolean },
): Promise<void> {
  await db
    .update(townProfiles)
    .set({
      // An open room keeps its link. A closed one gets a new link next time.
      shareCode: on
        ? sql`coalesce(${townProfiles.shareCode}, ${newCode()})`
        : null,
      showName,
      showBought,
    })
    .where(eq(townProfiles.userId, userId));
}

export async function readSharedRoom(
  db: Db,
  code: string,
): Promise<SharedRoom | null> {
  if (!/^[\w-]{16}$/.test(code)) return null;
  const [room] = await db
    .select({
      userId: townProfiles.userId,
      look: townProfiles.look,
      layout: townProfiles.layout,
      showName: townProfiles.showName,
      showBought: townProfiles.showBought,
      name: users.name,
    })
    .from(townProfiles)
    .innerJoin(users, eq(users.id, townProfiles.userId))
    .where(eq(townProfiles.shareCode, code));
  if (!room) return null;
  const owned = await db
    .select({ item: decorationsOwned.item })
    .from(decorationsOwned)
    .where(eq(decorationsOwned.userId, room.userId));
  const { hidden, ...layout } = cleanLayout(
    room.layout,
    owned.map(({ item }) => item),
  );
  const bought = room.showBought ? await listBought(db, room.userId) : [];
  return {
    name: room.showName ? room.name : null,
    look: parseLook(room.look),
    layout,
    shown: shownThings(bought, hidden),
  };
}

import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { lookText, parseLook } from "@/lib/town/character";
import { dailyCranes, GIFT_CRANES, QUEST_CRANES } from "@/lib/town/cranes";
import { vnDay } from "@/lib/town/day";
import { decoration } from "@/lib/town/decorations";
import { cleanLayout, type Layout } from "@/lib/town/home";
import type { TownMe } from "@/lib/town/me";
import { questAccepts } from "@/lib/town/quest";
import type { GuestDay } from "@/types/town-schema";
import { listProducts } from "../catalog/queries";
import type { Db, RunTx } from "../db-types";
import {
  craneClaims,
  decorationsOwned,
  questClaims,
  townProfiles,
} from "../schema";
import { listBought } from "./bought";
import { listRewards } from "./rewards";

export type TownDeps = { db: Db; tx: RunTx; now: () => Date };
/** A message that the visitor can read, or nothing when it worked. */
export type Refusal = {
  error: string;
  /** The browser shows a day that is over. */
  stale?: true;
} | null;

const NEW_DAY: Refusal = {
  error: "Sang ngày mới rồi. Phố có hạc và nhiệm vụ mới.",
  stale: true,
};

/** The first visit with an account: ten cranes to try the room. */
async function ensureProfile(db: Db, userId: string, look: string | null) {
  await db
    .insert(townProfiles)
    .values({ userId, look, cranes: GIFT_CRANES })
    .onConflictDoNothing();
}

const addCranes = (tx: Db, userId: string, count: number) =>
  tx
    .update(townProfiles)
    .set({ cranes: sql`${townProfiles.cranes} + ${count}` })
    .where(eq(townProfiles.userId, userId));

/** Each crane counts once, also with two requests at the same time. */
const claimCranes = (
  { tx }: TownDeps,
  userId: string,
  day: string,
  spots: number[],
) =>
  tx(async (db) => {
    const wanted = dailyCranes(day).filter((spot) => spots.includes(spot));
    if (wanted.length === 0) return;
    const saved = await db
      .insert(craneClaims)
      .values(wanted.map((spot) => ({ userId, day, spot })))
      .onConflictDoNothing()
      .returning({ spot: craneClaims.spot });
    if (saved.length > 0) await addCranes(db, userId, saved.length);
  });

const claimQuest = ({ tx }: TownDeps, userId: string, day: string) =>
  tx(async (db) => {
    const saved = await db
      .insert(questClaims)
      .values({ userId, day })
      .onConflictDoNothing()
      .returning({ day: questClaims.day });
    if (saved.length > 0) await addCranes(db, userId, QUEST_CRANES);
  });

export async function collectCrane(
  d: TownDeps,
  userId: string,
  { day, spot }: { day: string; spot: number },
): Promise<Refusal> {
  if (day !== vnDay(d.now())) return NEW_DAY;
  if (!dailyCranes(day).includes(spot)) {
    return { error: "Chỗ này hôm nay không có hạc." };
  }
  await ensureProfile(d.db, userId, null);
  await claimCranes(d, userId, day, [spot]);
  return null;
}

export async function finishQuest(
  d: TownDeps,
  userId: string,
  { day, slug }: { day: string; slug: string },
): Promise<Refusal> {
  if (day !== vnDay(d.now())) return NEW_DAY;
  if (!questAccepts(await listProducts(d.db), day, slug)) {
    return { error: "Chưa phải món này. Bạn tìm tiếp nhé." };
  }
  await ensureProfile(d.db, userId, null);
  await claimQuest(d, userId, day);
  return null;
}

/** The sign-in or the start of a visit. What a guest did today counts too. */
export async function enterTown(
  d: TownDeps,
  userId: string,
  { guest, look }: { guest: GuestDay | null; look: string },
): Promise<void> {
  await ensureProfile(d.db, userId, look);
  // Another day than today is over: its cranes are gone.
  if (!guest || guest.day !== vnDay(d.now())) return;
  if (guest.spots.length > 0) {
    await claimCranes(d, userId, guest.day, guest.spots);
  }
  if (guest.found)
    await finishQuest(d, userId, { ...guest, slug: guest.found });
}

/** Thrown to undo a purchase. */
class TooExpensive extends Error {}

export async function buyDecoration(
  d: TownDeps,
  userId: string,
  id: string,
): Promise<Refusal> {
  const item = decoration(id);
  if (!item) return { error: "Không tìm thấy món này." };
  try {
    await d.tx(async (tx) => {
      const added = await tx
        .insert(decorationsOwned)
        .values({ userId, item: id })
        .onConflictDoNothing()
        .returning({ item: decorationsOwned.item });
      // The second click of two: the thing is there and is paid.
      if (added.length === 0) return;
      const paid = await tx
        .update(townProfiles)
        .set({ cranes: sql`${townProfiles.cranes} - ${item.price}` })
        .where(
          and(
            eq(townProfiles.userId, userId),
            gte(townProfiles.cranes, item.price),
          ),
        )
        .returning({ cranes: townProfiles.cranes });
      if (paid.length === 0) throw new TooExpensive();
    });
    return null;
  } catch (error) {
    if (error instanceof TooExpensive) {
      return { error: "Bạn chưa đủ hạc cho món này." };
    }
    throw error;
  }
}

const listOwned = async (db: Db, userId: string) =>
  (
    await db
      .select({ item: decorationsOwned.item })
      .from(decorationsOwned)
      .where(eq(decorationsOwned.userId, userId))
  ).map(({ item }) => item);

/**
 * Changes one part of the saved room. The rest stays as it is in the database:
 * another device can have changed it.
 */
const changeRoom = (
  { tx }: TownDeps,
  userId: string,
  change: (saved: Layout) => Layout,
) =>
  tx(async (db) => {
    const [profile] = await db
      .select({ layout: townProfiles.layout })
      .from(townProfiles)
      .where(eq(townProfiles.userId, userId))
      .for("update");
    if (!profile) return;
    const owned = await listOwned(db, userId);
    const next = change(cleanLayout(profile.layout, owned));
    await db
      .update(townProfiles)
      .set({ layout: cleanLayout(next, owned) })
      .where(eq(townProfiles.userId, userId));
  });

export const saveRoom = (
  d: TownDeps,
  userId: string,
  room: Omit<Layout, "hidden">,
) => changeRoom(d, userId, ({ hidden }) => ({ ...room, hidden }));

export const hideBought = (d: TownDeps, userId: string, hidden: number[]) =>
  changeRoom(d, userId, (saved) => ({ ...saved, hidden }));

export const saveLook = ({ db }: TownDeps, userId: string, look: string) =>
  db
    .update(townProfiles)
    .set({ look: lookText(parseLook(look)) })
    .where(eq(townProfiles.userId, userId));

/** Everything that the browser shows of a visitor. Null: never in town. */
export async function readTown(
  { db, now }: TownDeps,
  userId: string,
): Promise<TownMe | null> {
  const day = vnDay(now());
  const [profiles, cranes, quests, owned, bought, rewards] = await Promise.all([
    db.select().from(townProfiles).where(eq(townProfiles.userId, userId)),
    db
      .select({ spot: craneClaims.spot })
      .from(craneClaims)
      .where(and(eq(craneClaims.userId, userId), eq(craneClaims.day, day))),
    db
      .select({ day: questClaims.day })
      .from(questClaims)
      .where(and(eq(questClaims.userId, userId), eq(questClaims.day, day))),
    listOwned(db, userId),
    listBought(db, userId),
    listRewards(db, userId, now()),
  ]);
  const profile = profiles[0];
  if (!profile) return null;
  return {
    day,
    cranes: profile.cranes,
    spots: cranes.map(({ spot }) => spot),
    questDone: quests.length > 0,
    owned,
    layout: cleanLayout(profile.layout, owned),
    look: profile.look === null ? null : parseLook(profile.look),
    bought,
    rewards,
    share: {
      code: profile.shareCode,
      showName: profile.showName,
      showBought: profile.showBought,
    },
  };
}

import "server-only";
import { randomInt } from "node:crypto";
import { and, asc, count, desc, eq, gt, gte, isNotNull } from "drizzle-orm";
import { isCouponUsable } from "@/lib/pricing/coupon";
import { vnDay } from "@/lib/town/day";
import { hasFullCollection } from "@/lib/town/decorations";
import {
  MILESTONES,
  type Milestone,
  type Reward,
  type RewardCode,
  type RewardSetting,
} from "@/lib/town/rewards";
import { parseVnDateTime } from "@/lib/vn-time";
import type { Db } from "../db-types";
import {
  accounts,
  craneClaims,
  decorationsOwned,
  discountCode,
  discountCodeOrder,
  orders,
  questClaims,
  rewardClaims,
  rewardSettings,
  users,
} from "../schema";
import type { Refusal, TownDeps } from "./profile";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Without 0, O, 1, I and L: a customer can also type the code. */
const LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const newCode = () =>
  `HAC-${Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;

/** The start of the month of Vietnam. */
const monthOf = (now: Date) =>
  parseVnDateTime(`${vnDay(now).slice(0, 7)}-01T00:00`)!;

async function reached(
  db: Db,
  userId: string,
  milestone: Milestone,
): Promise<boolean> {
  if (milestone === "collection") {
    const owned = await db
      .select({ item: decorationsOwned.item })
      .from(decorationsOwned)
      .where(eq(decorationsOwned.userId, userId));
    return hasFullCollection(owned.map(({ item }) => item));
  }
  const [crane] = await db
    .select({ day: craneClaims.day })
    .from(craneClaims)
    .where(eq(craneClaims.userId, userId))
    .limit(1);
  const [quest] = await db
    .select({ day: questClaims.day })
    .from(questClaims)
    .where(eq(questClaims.userId, userId))
    .limit(1);
  return !!crane && !!quest;
}

/** Somebody checked the address: this shop, Google or GitHub. */
async function isRealAccount(db: Db, userId: string): Promise<boolean> {
  const [user] = await db
    .select({ emailVerified: users.emailVerified })
    .from(users)
    .where(eq(users.id, userId));
  if (user?.emailVerified) return true;
  const [account] = await db
    .select({ provider: accounts.provider })
    .from(accounts)
    .where(eq(accounts.userId, userId))
    .limit(1);
  return !!account;
}

/**
 * Makes the code of a milestone, once for each customer. The lock on the
 * setting lets one claim count at a time, so the month limit holds.
 */
export const claimReward = (
  { tx, now }: TownDeps,
  userId: string,
  milestone: Milestone,
): Promise<Refusal> =>
  tx(async (db) => {
    const [setting] = await db
      .select()
      .from(rewardSettings)
      .where(eq(rewardSettings.milestone, milestone))
      .for("update");
    const [had] = await db
      .select({ milestone: rewardClaims.milestone })
      .from(rewardClaims)
      .where(
        and(
          eq(rewardClaims.userId, userId),
          eq(rewardClaims.milestone, milestone),
        ),
      );
    // The second click of two: the code is there.
    if (had) return null;
    if (!setting?.active) return { error: "Quà này đang tạm dừng." };
    if (!(await reached(db, userId, milestone))) {
      return { error: "Bạn chưa đạt mốc này." };
    }
    if (!(await isRealAccount(db, userId))) {
      return { error: "Bạn xác minh email trước rồi nhận mã nhé." };
    }
    const at = now();
    const [{ given }] = await db
      .select({ given: count() })
      .from(rewardClaims)
      .where(
        and(
          eq(rewardClaims.milestone, milestone),
          gte(rewardClaims.createdAt, monthOf(at)),
        ),
      );
    if (given >= setting.monthlyLimit) {
      return {
        error: "Tháng này đã phát hết mã. Bạn quay lại vào tháng sau nhé.",
      };
    }
    const [code] = await db
      .insert(discountCode)
      .values({
        code: newCode(),
        discountType: "Fixed",
        discountAmount: setting.amount,
        allProducts: true,
        limit: 1,
        expiresAt: new Date(at.getTime() + setting.days * DAY_MS),
        ownerId: userId,
        minOrder: setting.minOrder,
      })
      .returning({ id: discountCode.id });
    await db
      .insert(rewardClaims)
      .values({ userId, milestone, codeId: code.id, createdAt: at });
    return null;
  });

/** Codes that wait in an order that this customer did not pay yet. */
async function heldCodes(db: Db, userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: discountCodeOrder.discountCodeId })
    .from(discountCodeOrder)
    .innerJoin(orders, eq(orders.id, discountCodeOrder.orderId))
    .where(
      and(
        eq(orders.userId, userId),
        eq(orders.status, "awaiting_payment"),
        eq(orders.couponHeld, true),
      ),
    );
  return new Set(rows.map(({ id }) => id));
}

type CodeRow = typeof discountCode.$inferSelect;
/** The same answer as the checkout: an unpaid order does not use the code. */
const isMine = (row: CodeRow, held: Set<string>, now: Date) =>
  isCouponUsable(
    { ...row, uses: (row.uses ?? 0) - (held.has(row.id) ? 1 : 0) },
    now,
  );

const toCode = (row: CodeRow): RewardCode => ({
  code: row.code,
  amount: row.discountAmount,
  minOrder: row.minOrder ?? 0,
  expiresAt: row.expiresAt!.toISOString(),
});

/** What the study room shows. A milestone that is off shows only to its owner. */
export async function listRewards(
  db: Db,
  userId: string,
  now: Date,
): Promise<Reward[]> {
  const settings = await db.select().from(rewardSettings);
  const claims = await db
    .select({ milestone: rewardClaims.milestone, code: discountCode })
    .from(rewardClaims)
    .leftJoin(discountCode, eq(discountCode.id, rewardClaims.codeId))
    .where(eq(rewardClaims.userId, userId));
  const held = await heldCodes(db, userId);
  const rewards: Reward[] = [];
  for (const milestone of MILESTONES) {
    const setting = settings.find((row) => row.milestone === milestone);
    if (!setting) continue;
    const { amount, minOrder, days, active } = setting;
    const offer = { milestone, amount, minOrder, days };
    const claim = claims.find((row) => row.milestone === milestone);
    if (claim) {
      const usable = !!claim.code && isMine(claim.code, held, now);
      rewards.push({
        ...offer,
        state: usable ? "got" : "used",
        code: usable ? toCode(claim.code!) : null,
      });
    } else if (active) {
      const ready = await reached(db, userId, milestone);
      rewards.push({ ...offer, state: ready ? "ready" : "open", code: null });
    }
  }
  return rewards;
}

/** The codes that this customer can use at the checkout now. */
export async function listMyCodes(
  db: Db,
  userId: string,
  now: Date,
): Promise<RewardCode[]> {
  const rows = await db
    .select()
    .from(discountCode)
    .where(eq(discountCode.ownerId, userId))
    .orderBy(asc(discountCode.expiresAt));
  const held = await heldCodes(db, userId);
  return rows
    .filter((row) => row.expiresAt && isMine(row, held, now))
    .map(toCode);
}

export type RewardReport = RewardSetting & {
  /** Codes of this month, of all time, and the used ones. */
  month: number;
  total: number;
  used: number;
};

/** For the dashboard. */
export async function readRewardReport(
  db: Db,
  now: Date,
): Promise<RewardReport[]> {
  const settings = await db.select().from(rewardSettings);
  const by = { milestone: rewardClaims.milestone, count: count() };
  const total = await db
    .select(by)
    .from(rewardClaims)
    .groupBy(rewardClaims.milestone);
  const month = await db
    .select(by)
    .from(rewardClaims)
    .where(gte(rewardClaims.createdAt, monthOf(now)))
    .groupBy(rewardClaims.milestone);
  const used = await db
    .select(by)
    .from(rewardClaims)
    .innerJoin(discountCode, eq(discountCode.id, rewardClaims.codeId))
    .where(and(isNotNull(discountCode.ownerId), gt(discountCode.uses, 0)))
    .groupBy(rewardClaims.milestone);
  return MILESTONES.flatMap((milestone) => {
    const setting = settings.find((row) => row.milestone === milestone);
    if (!setting) return [];
    const of = (rows: typeof total) =>
      rows.find((row) => row.milestone === milestone)?.count ?? 0;
    return { ...setting, month: of(month), total: of(total), used: of(used) };
  });
}

const ISSUED_SHOWN = 50;

/** The newest codes, so that the owner can stop one. */
export async function listIssuedCodes(db: Db) {
  const rows = await db
    .select({
      id: discountCode.id,
      code: discountCode.code,
      milestone: rewardClaims.milestone,
      email: users.email,
      createdAt: rewardClaims.createdAt,
      isActive: discountCode.isActive,
      uses: discountCode.uses,
    })
    .from(rewardClaims)
    .innerJoin(discountCode, eq(discountCode.id, rewardClaims.codeId))
    .innerJoin(users, eq(users.id, rewardClaims.userId))
    .orderBy(desc(rewardClaims.createdAt))
    .limit(ISSUED_SHOWN);
  return rows.map(({ uses, ...row }) => ({ ...row, used: (uses ?? 0) > 0 }));
}
export type IssuedCode = Awaited<ReturnType<typeof listIssuedCodes>>[number];

export const saveRewardSetting = (
  db: Db,
  { milestone, ...values }: RewardSetting,
) =>
  db
    .insert(rewardSettings)
    .values({ milestone, ...values })
    .onConflictDoUpdate({ target: rewardSettings.milestone, set: values });

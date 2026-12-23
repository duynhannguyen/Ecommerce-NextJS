import "server-only";
import { and, asc, eq, gt, isNull, lte, or } from "drizzle-orm";
import { MAX_LIVE_BANNERS, type BannerView } from "@/lib/banner";
import type { Db } from "../db-types";
import { banner } from "../schema";

/** The banners that run at `now`, in the sequence of the admin. */
export async function listLiveBanners(db: Db, now: Date): Promise<BannerView[]> {
  const rows = await db
    .select({
      id: banner.id,
      kind: banner.kind,
      title: banner.title,
      buttonLabel: banner.buttonLabel,
      href: banner.href,
      imageUrl: banner.imageUrl,
      mobileImageUrl: banner.mobileImageUrl,
      alt: banner.alt,
      color: banner.color,
      startsAt: banner.startsAt,
      endsAt: banner.endsAt,
    })
    .from(banner)
    .where(
      and(
        eq(banner.active, true),
        or(isNull(banner.startsAt), lte(banner.startsAt, now)),
        or(isNull(banner.endsAt), gt(banner.endsAt, now))
      )
    )
    .orderBy(asc(banner.order), asc(banner.id))
    .limit(MAX_LIVE_BANNERS);
  return rows.map(({ alt, startsAt, endsAt, ...row }) => ({
    ...row,
    alt: alt ?? "",
    startsAt: startsAt?.toISOString() ?? null,
    endsAt: endsAt?.toISOString() ?? null,
  }));
}

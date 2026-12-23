import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { bannerStatus } from "@/lib/banner";
import { formatVn, toVnInput } from "@/lib/vn-time";
import { db } from "@/server";
import { requireAdmin } from "@/server/require-admin";
import { banner } from "@/server/schema";
import BannerList from "./banner-list";

export const metadata: Metadata = { title: "Banner" };

const Banners = async () => {
  await requireAdmin();
  const rows = await db
    .select()
    .from(banner)
    .orderBy(asc(banner.order), asc(banner.id));
  const now = new Date();

  return (
    <BannerList
      banners={rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        title: row.title,
        buttonLabel: row.buttonLabel,
        href: row.href,
        imageUrl: row.imageUrl,
        mobileImageUrl: row.mobileImageUrl,
        alt: row.alt,
        color: row.color,
        active: row.active,
        startsAt: row.startsAt ? toVnInput(row.startsAt) : "",
        endsAt: row.endsAt ? toVnInput(row.endsAt) : "",
        // Worked out here: the browser would use its own clock.
        status: bannerStatus(row, now),
        runs: [
          row.startsAt ? `Từ ${formatVn(row.startsAt)}` : "Chạy ngay",
          row.endsAt ? `đến ${formatVn(row.endsAt)}` : "không hết hạn",
        ].join(", "),
      }))}
    />
  );
};

export default Banners;

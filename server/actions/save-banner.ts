"use server";

import { eq, max } from "drizzle-orm";
import { BannerSchema } from "@/lib/banner";
import { parseVnDateTime } from "@/lib/vn-time";
import { db } from "..";
import { revalidateBanners } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { banner } from "../schema";

const saveBanner = adminAction
  .schema(BannerSchema)
  .action(async ({ parsedInput: { id, startsAt, endsAt, ...fields } }) => {
    const values = {
      ...fields,
      startsAt: parseVnDateTime(startsAt ?? ""),
      endsAt: parseVnDateTime(endsAt ?? ""),
    };
    if (id) {
      const [saved] = await db
        .update(banner)
        .set(values)
        .where(eq(banner.id, id))
        .returning({ id: banner.id });
      if (!saved) {
        // The list on the screen is old.
        revalidateBanners();
        return { error: "Không tìm thấy banner này." };
      }
    } else {
      const [last] = await db.select({ order: max(banner.order) }).from(banner);
      await db
        .insert(banner)
        .values({ ...values, order: (last.order ?? -1) + 1 });
    }
    revalidateBanners();
    return { success: "Đã lưu banner." };
  });

export { saveBanner };

"use server";

import { eq } from "drizzle-orm";
import { BannerIdSchema } from "@/lib/banner";
import { db } from "..";
import { revalidateBanners } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { banner } from "../schema";

const deleteBanner = adminAction
  .schema(BannerIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    const [deleted] = await db
      .delete(banner)
      .where(eq(banner.id, id))
      .returning({ id: banner.id });
    // Also when it is gone: the list on the screen is old.
    revalidateBanners();
    if (!deleted) return { error: "Không tìm thấy banner này." };
    return { success: "Đã xóa banner." };
  });

export { deleteBanner };

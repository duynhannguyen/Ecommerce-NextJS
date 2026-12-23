"use server";

import { eq } from "drizzle-orm";
import { ToggleBannerSchema } from "@/lib/banner";
import { db } from "..";
import { revalidateBanners } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { banner } from "../schema";

// The wanted state, not "the other one": a second click changes nothing.
const toggleBanner = adminAction
  .schema(ToggleBannerSchema)
  .action(async ({ parsedInput: { id, active } }) => {
    const [saved] = await db
      .update(banner)
      .set({ active })
      .where(eq(banner.id, id))
      .returning({ id: banner.id });
    // Also when it is gone: the list on the screen is old.
    revalidateBanners();
    if (!saved) return { error: "Không tìm thấy banner này." };
    return { success: active ? "Đã bật banner." : "Đã tắt banner." };
  });

export { toggleBanner };

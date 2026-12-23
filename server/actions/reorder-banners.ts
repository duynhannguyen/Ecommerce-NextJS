"use server";

import { asc, eq } from "drizzle-orm";
import { ReorderBannerSchema } from "@/lib/banner";
import { moveCategory } from "@/lib/move-category";
import { db } from "..";
import { revalidateBanners } from "../catalog/revalidate";
import { adminAction } from "../safe-action";
import { banner } from "../schema";
import { runTx } from "../tx";

const reorderBanners = adminAction
  .schema(ReorderBannerSchema)
  .action(async ({ parsedInput: { id, direction, seen } }) => {
    const moved = await runTx(async (tx) => {
      // Sorted by id only, so that each move locks in the same sequence. A
      // second move waits here and then reads the new numbers.
      const rows = await tx
        .select({ id: banner.id, order: banner.order })
        .from(banner)
        .orderBy(asc(banner.id))
        .for("update");
      const current = [...rows]
        .sort((a, b) => a.order - b.order || a.id - b.id)
        .map((row) => row.id);
      // Another admin changed the list: this move is not the one on screen.
      if (current.join() !== seen.join()) return false;
      const changes = moveCategory(rows, id, direction);
      if (!changes) return false;
      for (const { id, order } of changes) {
        await tx.update(banner).set({ order }).where(eq(banner.id, id));
      }
      return true;
    });
    // Also after a refusal: the page then shows the list of now.
    revalidateBanners();
    if (!moved) {
      return {
        error:
          "Danh sách banner vừa thay đổi. Bạn tải lại trang rồi thử lại nhé.",
      };
    }
    return { success: "Đã đổi thứ tự." };
  });

export { reorderBanners };

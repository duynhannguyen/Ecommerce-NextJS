"use server";

import { FlashSaleSchema } from "@/lib/flash-sale";
import { db } from "..";
import { revalidateFlashSales } from "../catalog/revalidate";
import { saveFlashSale as save } from "../flash-sale/save";
import { adminAction } from "../safe-action";
import { runTx } from "../tx";

const saveFlashSale = adminAction
  .schema(FlashSaleSchema)
  .action(async ({ parsedInput }) => {
    const result = await save(
      { db, tx: runTx, now: () => new Date() },
      parsedInput
    );
    // Also on an error: the list on the screen may be old.
    revalidateFlashSales();
    if (!result.ok) {
      return { error: result.message, productId: result.productId };
    }
    return { success: "Đã lưu đợt flash sale.", id: result.id };
  });

export { saveFlashSale };

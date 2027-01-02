"use server";

import { FlashSaleIdSchema } from "@/lib/flash-sale";
import { db } from "..";
import { revalidateFlashSales } from "../catalog/revalidate";
import { deleteFlashSale as remove } from "../flash-sale/save";
import { adminAction } from "../safe-action";
import { runTx } from "../tx";

const deleteFlashSale = adminAction
  .schema(FlashSaleIdSchema)
  .action(async ({ parsedInput: { id } }) => {
    const result = await remove(
      { db, tx: runTx, now: () => new Date() },
      id
    );
    revalidateFlashSales();
    if (!result.ok) return { error: result.message };
    return { success: "Đã xóa đợt sale." };
  });

export { deleteFlashSale };

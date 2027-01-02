"use server";

import { ToggleFlashSaleSchema } from "@/lib/flash-sale";
import { db } from "..";
import { revalidateFlashSales } from "../catalog/revalidate";
import { setFlashSaleActive } from "../flash-sale/save";
import { adminAction } from "../safe-action";
import { runTx } from "../tx";

// The wanted state, not "the other one": a second click changes nothing.
const toggleFlashSale = adminAction
  .schema(ToggleFlashSaleSchema)
  .action(async ({ parsedInput: { id, active } }) => {
    const result = await setFlashSaleActive(
      { db, tx: runTx, now: () => new Date() },
      id,
      active
    );
    revalidateFlashSales();
    if (!result.ok) return { error: result.message };
    return { success: active ? "Đã bật đợt sale." : "Đã tắt đợt sale." };
  });

export { toggleFlashSale };

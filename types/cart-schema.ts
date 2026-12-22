import * as z from "zod";

export const CartLinesSchema = z
  .array(
    z.object({
      // The column is int4: a larger id makes the query fail.
      variantId: z.number().int().positive().max(2147483647),
      quantity: z.number().int().min(1).max(99),
    })
  )
  .max(50);

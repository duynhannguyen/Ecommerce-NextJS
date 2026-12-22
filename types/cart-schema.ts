import * as z from "zod";

export const CartLinesSchema = z
  .array(
    z.object({
      variantId: z.number().int().positive(),
      quantity: z.number().int().min(1).max(99),
    })
  )
  .max(50);

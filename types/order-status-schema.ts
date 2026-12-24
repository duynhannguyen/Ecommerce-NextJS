import * as z from "zod";

export const SetOrderStatusSchema = z.object({
  orderId: z.number().int().positive(),
  to: z.enum(["shipping", "completed", "cancelled"]),
});

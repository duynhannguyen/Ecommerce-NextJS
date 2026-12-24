"use server";

import { CartLinesSchema } from "@/types/cart-schema";
import * as z from "zod";
import { db } from "..";
import { auth } from "../auth";
import { loadQuote } from "../orders/load-quote";
import { publicAction } from "../safe-action";

/** Public, because a guest cart needs a quote too. */
const getCartQuote = publicAction
  .schema(
    z.object({ lines: CartLinesSchema, couponCode: z.string().optional() })
  )
  .action(async ({ parsedInput: { lines, couponCode } }) => {
    const session = await auth();
    const quote = await loadQuote(db, {
      lines,
      couponCode,
      userId: session?.user?.id ?? null,
      now: new Date(),
    });
    return { success: quote };
  });

export { getCartQuote };

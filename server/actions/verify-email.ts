"use server";

import { z } from "zod";
import { db } from "..";
import { consumeEmailToken } from "../auth-tokens";
import { publicAction } from "../safe-action";

export const verifyEmail = publicAction
  .schema(z.object({ token: z.string().min(1) }))
  .action(async ({ parsedInput: { token } }) => {
    const result = await consumeEmailToken(db, token, new Date());
    if (!result.ok) return { error: result.error };
    return { success: "Email của bạn đã được xác nhận." };
  });

"use server";

import { ResetSchema } from "@/types/reset-schema";
import { publicAction } from "../safe-action";
import { db } from "..";
import { eq } from "drizzle-orm";
import { users } from "../schema";
import { createPasswordResetToken } from "../auth-tokens";
import { sendPasswordResetEmail } from "./email";

type Result = { success?: string; error?: string };

const passwordReset = publicAction
  .schema(ResetSchema)
  .action(async ({ parsedInput: { email } }): Promise<Result> => {
    // Same answer in every case, so nobody learns which emails have accounts.
    const answer = {
      success: "Nếu email có tài khoản, bạn sẽ nhận được link đặt lại mật khẩu.",
    };
    try {
      const user = await db.query.users.findFirst({
        where: eq(users.email, email),
      });
      if (!user) return answer;

      const token = await createPasswordResetToken(db, email);
      const { ok } = await sendPasswordResetEmail(email, token);
      if (!ok) console.error("Password reset email not sent");
    } catch (error) {
      console.error(
        "Password reset failed:",
        error instanceof Error ? error.message : error
      );
    }
    return answer;
  });

export { passwordReset };

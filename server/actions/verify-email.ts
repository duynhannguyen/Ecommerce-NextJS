"use server";

import { VerifyEmailSchema } from "@/types/verify-email-schema";
import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { AuthError } from "next-auth";
import { db } from "..";
import { signIn } from "../auth";
import {
  BAD_EMAIL_LINK,
  consumeEmailToken,
  findEmailToken,
} from "../auth-tokens";
import { publicAction } from "../safe-action";
import { users } from "../schema";

type Result = { success?: string; error?: string };

const verifyEmail = publicAction
  .schema(VerifyEmailSchema)
  .action(async ({ parsedInput: { token, password } }): Promise<Result> => {
    const found = await findEmailToken(db, token, new Date());
    if (!found.ok) return { error: found.error };
    const user = await db.query.users.findFirst({
      where: eq(users.email, found.email),
    });
    if (!user?.password) return { error: BAD_EMAIL_LINK };
    // The link alone is not enough: a stranger can register this email and
    // choose the password. The token stays when the password is wrong.
    if (!(await bcrypt.compare(password, user.password))) {
      return {
        error:
          'Mật khẩu không đúng. Nếu bạn không nhớ, hãy chọn "Quên mật khẩu".',
      };
    }

    const result = await consumeEmailToken(db, token, new Date(), user.password);
    if (!result.ok) return { error: result.error };

    const success = { success: "Email của bạn đã được xác nhận." };
    // With 2-step on, the user signs in on the login page and gets a code.
    if (user.twoFactorEnabled) return success;
    try {
      await signIn("credentials", {
        email: result.email,
        password,
        redirectTo: "/",
      });
    } catch (error) {
      // The email is verified, so the login page still works.
      if (!(error instanceof AuthError)) throw error;
    }
    return success;
  });

export { verifyEmail };

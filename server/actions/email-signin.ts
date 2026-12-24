"use server";
import { LoginSchema } from "@/types/login-schema";
import { safeCallbackUrl } from "@/lib/safe-callback-url";
import * as z from "zod";
import { publicAction } from "../safe-action";
import { db } from "@/server/index";
import { eq } from "drizzle-orm";
import { users } from "../schema";
import bcrypt from "bcrypt";
import { createEmailToken, createTwoFactorCode } from "../auth-tokens";
import sendVerificationEmail, { sendTwoFactorTokenEmail } from "./email";
import { signIn } from "../auth";
import { AuthError } from "next-auth";

const WRONG_PASSWORD = "Email hoặc mật khẩu không đúng.";

const emailSignIn = publicAction
  .schema(LoginSchema.extend({ callbackUrl: z.string().optional() }))
  .action(async ({ parsedInput: { email, password, code, callbackUrl } }) => {
    const user = await db.query.users.findFirst({
      where: eq(users.email, email),
    });
    // The password comes first: nothing is sent to a stranger.
    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      return { error: WRONG_PASSWORD };
    }

    if (!user.emailVerified) {
      const token = await createEmailToken(db, email);
      const { ok } = await sendVerificationEmail(email, token);
      if (!ok) {
        return { error: "Chưa gửi được email xác nhận. Bạn thử lại sau nhé." };
      }
      return { success: "Bạn mở email và bấm vào link để xác nhận nhé." };
    }

    if (user.twoFactorEnabled && !code) {
      const newCode = await createTwoFactorCode(db, email);
      const { ok } = await sendTwoFactorTokenEmail(email, newCode);
      if (!ok) {
        return { error: "Chưa gửi được mã đăng nhập. Bạn thử lại sau nhé." };
      }
      return { twoFactor: "Mã đăng nhập đã được gửi." };
    }

    try {
      // authorize() checks everything again. An undefined value would arrive
      // there as the text "undefined", so leave code out when there is none.
      await signIn("credentials", {
        email,
        password,
        ...(user.twoFactorEnabled && { code }),
        redirectTo: safeCallbackUrl(callbackUrl),
      });
      return { success: "Đăng nhập thành công." };
    } catch (error) {
      if (error instanceof AuthError) {
        if (!user.twoFactorEnabled) return { error: WRONG_PASSWORD };
        // authorize() deleted the code, so the user starts again.
        return {
          error: "Mã không đúng. Bạn đăng nhập lại để nhận mã mới nhé.",
          restart: true,
        };
      }
      throw error;
    }
  });

export { emailSignIn };

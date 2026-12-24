"use server";

import { RegisterSchema } from "@/types/register-schema";
import { publicAction } from "../safe-action";
import { db } from "..";
import { users } from "../schema";
import { and, eq, isNull } from "drizzle-orm";
import bcrypt from "bcrypt";
import { createEmailToken } from "../auth-tokens";
import sendVerificationEmail from "./email";

const EmailRegister = publicAction
  .schema(RegisterSchema)
  .action(async ({ parsedInput: { email, password, name } }) => {
    const exitstingUser = await db.query.users.findFirst({
      where: eq(users.email, email),
    });

    if (exitstingUser?.emailVerified) {
      return { error: "Email này đã được dùng." };
    }
    // Unverified and no password: the account belongs to Google or Github.
    if (exitstingUser && !exitstingUser.password) {
      return {
        error:
          "Email này đã được dùng. Bạn đăng nhập bằng Google hoặc GitHub như lần đầu nhé.",
      };
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    if (exitstingUser) {
      // Nobody proved they own this email yet, so an older password must not
      // survive: somebody else could have set it.
      // The owner can verify the account while the hash runs.
      const updated = await db
        .update(users)
        .set({ name, password: hashedPassword })
        .where(
          and(eq(users.id, exitstingUser.id), isNull(users.emailVerified))
        )
        .returning({ id: users.id });
      if (updated.length === 0) {
        return { error: "Email này đã được dùng." };
      }
    } else {
      await db.insert(users).values({ email, name, password: hashedPassword });
    }

    const token = await createEmailToken(db, email);
    const { ok } = await sendVerificationEmail(email, token);
    if (!ok) {
      return { error: "Chưa gửi được email xác nhận. Bạn thử lại sau nhé." };
    }
    return { success: "Bạn mở email và bấm vào link để xác nhận nhé." };
  });

export { EmailRegister };

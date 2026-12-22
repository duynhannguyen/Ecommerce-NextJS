"use server";

import { newPasswordSchema } from "@/types/new-password-schema";
import { publicAction } from "../safe-action";
import { findPasswordResetToken } from "../auth-tokens";
import { db } from "..";
import { and, eq, isNull } from "drizzle-orm";
import { passwordResetToken, users } from "../schema";
import bcrypt from "bcrypt";
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";

type Result = { success?: string; error?: string };

const newPassword = publicAction
  .schema(newPasswordSchema)
  .action(async ({ parsedInput: { password, token } }): Promise<Result> => {
    const invalid = {
      error: "Link đặt lại mật khẩu không đúng hoặc đã hết hạn.",
    };
    if (!token) return invalid;

    const exitstingToken = await findPasswordResetToken(db, token, new Date());
    if (!exitstingToken) return invalid;

    const exitstingUser = await db.query.users.findFirst({
      where: eq(users.email, exitstingToken.email),
    });
    if (!exitstingUser) return invalid;

    const hashedPassword = await bcrypt.hash(password, 10);
    const pool = new Pool({ connectionString: process.env.POSTGRES_URL });
    try {
      return await drizzle(pool).transaction(async (tx) => {
        // Delete first: only one request can use the link.
        const claimed = await tx
          .delete(passwordResetToken)
          .where(eq(passwordResetToken.id, exitstingToken.id))
          .returning();
        if (!claimed.length) return invalid;

        await tx
          .update(users)
          .set({ password: hashedPassword })
          .where(eq(users.id, exitstingUser.id));
        // The reset link proves that this person owns the mailbox.
        await tx
          .update(users)
          .set({ emailVerified: new Date() })
          .where(
            and(eq(users.id, exitstingUser.id), isNull(users.emailVerified))
          );
        return { success: "Mật khẩu đã được đổi." };
      });
    } finally {
      await pool.end();
    }
  });

export default newPassword;

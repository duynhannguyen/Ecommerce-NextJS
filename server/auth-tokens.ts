import "server-only";
import crypto from "crypto";
import { and, eq } from "drizzle-orm";
import type { Db } from "./db-types";
import {
  emailTokens,
  passwordResetToken,
  twoFactorTokens,
  users,
} from "./schema";

// Never import this from the browser: every create function returns a secret.

const expiresAt = () => new Date(Date.now() + 3600 * 1000);

export async function createEmailToken(db: Db, email: string): Promise<string> {
  const token = crypto.randomUUID();
  await db.delete(emailTokens).where(eq(emailTokens.email, email));
  await db.insert(emailTokens).values({ email, token, expires: expiresAt() });
  return token;
}

type EmailTokenResult =
  | { ok: true; email: string }
  | { ok: false; error: string };

const checkEmailToken = (
  row: { email: string; expires: Date } | undefined,
  now: Date
): EmailTokenResult => {
  if (!row) return { ok: false, error: BAD_EMAIL_LINK };
  if (row.expires < now) {
    return {
      ok: false,
      error: "Link xác nhận đã hết hạn. Bạn đăng nhập để nhận link mới.",
    };
  }
  return { ok: true, email: row.email };
};

export const BAD_EMAIL_LINK = "Link xác nhận không đúng hoặc đã được dùng.";

/** Reads the token and leaves it in place. */
export async function findEmailToken(
  db: Db,
  token: string,
  now: Date
): Promise<EmailTokenResult> {
  const [row] = await db
    .select()
    .from(emailTokens)
    .where(eq(emailTokens.token, token));
  return checkEmailToken(row, now);
}

/**
 * Deletes the token and marks its email as verified. With passwordHash, only an
 * account that still has that password is verified.
 */
export async function consumeEmailToken(
  db: Db,
  token: string,
  now: Date,
  passwordHash?: string
): Promise<EmailTokenResult> {
  // Delete first: only one request can claim the token.
  const [row] = await db
    .delete(emailTokens)
    .where(eq(emailTokens.token, token))
    .returning();
  const result = checkEmailToken(row, now);
  if (!result.ok) return result;

  const updated = await db
    .update(users)
    .set({ emailVerified: now })
    .where(
      and(
        eq(users.email, result.email),
        passwordHash ? eq(users.password, passwordHash) : undefined
      )
    )
    .returning({ id: users.id });
  if (!updated.length) return { ok: false, error: BAD_EMAIL_LINK };
  return result;
}

export async function createPasswordResetToken(
  db: Db,
  email: string
): Promise<string> {
  const token = crypto.randomUUID();
  await db.delete(passwordResetToken).where(eq(passwordResetToken.email, email));
  await db
    .insert(passwordResetToken)
    .values({ email, token, expires: expiresAt() });
  return token;
}

export async function findPasswordResetToken(
  db: Db,
  token: string,
  now: Date
): Promise<{ id: string; email: string } | null> {
  const [row] = await db
    .select()
    .from(passwordResetToken)
    .where(eq(passwordResetToken.token, token));
  if (!row || row.expires < now) return null;
  return { id: row.id, email: row.email };
}

export async function createTwoFactorCode(
  db: Db,
  email: string
): Promise<string> {
  const code = crypto.randomInt(100_000, 1_000_000).toString();
  await db.delete(twoFactorTokens).where(eq(twoFactorTokens.email, email));
  await db
    .insert(twoFactorTokens)
    .values({ email, token: code, expires: expiresAt() });
  return code;
}

/** One try per code: a wrong one deletes it too, so it cannot be guessed. */
export async function consumeTwoFactorCode(
  db: Db,
  email: string,
  code: string,
  now: Date
): Promise<boolean> {
  const rows = await db
    .delete(twoFactorTokens)
    .where(eq(twoFactorTokens.email, email))
    .returning();
  return rows.some((row) => row.token === code && row.expires >= now);
}

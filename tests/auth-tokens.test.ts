import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import {
  consumeEmailToken,
  consumeTwoFactorCode,
  createEmailToken,
  createPasswordResetToken,
  createTwoFactorCode,
  findPasswordResetToken,
} from "@/server/auth-tokens";
import type { Db } from "@/server/db-types";
import { emailTokens, users } from "@/server/schema";
import { createTestDb } from "./helpers/db";

let db: Db;
let close: () => Promise<void>;
const now = new Date();
const later = () => new Date(now.getTime() + 61 * 60 * 1000);

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(users);
  await db.insert(users).values({ email: "a@x.vn" });
});

test("xác minh bằng token, không bằng email", async () => {
  const token = await createEmailToken(db, "a@x.vn");
  expect((await consumeEmailToken(db, "a@x.vn", now)).ok).toBe(false);
  expect(await consumeEmailToken(db, token, now)).toEqual({ ok: true, email: "a@x.vn" });
  const [user] = await db.select().from(users).where(eq(users.email, "a@x.vn"));
  expect(user.emailVerified).toEqual(now);
  expect((await consumeEmailToken(db, token, now)).ok).toBe(false);
});

test("token mới thay token cũ", async () => {
  const old = await createEmailToken(db, "a@x.vn");
  const token = await createEmailToken(db, "a@x.vn");
  expect((await consumeEmailToken(db, old, now)).ok).toBe(false);
  expect((await consumeEmailToken(db, token, now)).ok).toBe(true);
});

test("token quá 1 giờ thì không dùng được", async () => {
  const email = await createEmailToken(db, "a@x.vn");
  expect((await consumeEmailToken(db, email, later())).ok).toBe(false);
  const reset = await createPasswordResetToken(db, "a@x.vn");
  expect(await findPasswordResetToken(db, reset, later())).toBeNull();
  const code = await createTwoFactorCode(db, "a@x.vn");
  expect(await consumeTwoFactorCode(db, "a@x.vn", code, later())).toBe(false);
});

test("token của email không còn tài khoản thì không xác minh", async () => {
  const token = await createEmailToken(db, "khong@x.vn");
  expect((await consumeEmailToken(db, token, now)).ok).toBe(false);
  expect(await db.select().from(emailTokens)).toEqual([]);
});

test("token đặt lại mật khẩu trả đúng email", async () => {
  const token = await createPasswordResetToken(db, "a@x.vn");
  expect(await findPasswordResetToken(db, token, now)).toMatchObject({ email: "a@x.vn" });
  expect(await findPasswordResetToken(db, "a@x.vn", now)).toBeNull();
});

test("mã 2 bước chỉ dùng một lần và đúng email", async () => {
  const code = await createTwoFactorCode(db, "a@x.vn");
  expect(code).toMatch(/^\d{6}$/);
  expect(await consumeTwoFactorCode(db, "b@x.vn", code, now)).toBe(false);
  expect(await consumeTwoFactorCode(db, "a@x.vn", code, now)).toBe(true);
  expect(await consumeTwoFactorCode(db, "a@x.vn", code, now)).toBe(false);
});

import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import type { Db } from "@/server/db-types";
import {
  emailTokens,
  passwordResetToken,
  twoFactorTokens,
  users,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";

const state = vi.hoisted(() => ({ db: undefined as unknown }));
const auth = vi.hoisted(() => vi.fn());
const signIn = vi.hoisted(() => vi.fn());
const mail = vi.hoisted(() => ({
  verify: vi.fn(),
  reset: vi.fn(),
  code: vi.fn(),
}));

vi.mock("@/server", () => ({
  get db() {
    return state.db;
  },
}));
vi.mock("@/server/auth", () => ({ auth, signIn }));
vi.mock("next-auth", () => ({ AuthError: class extends Error {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server/actions/email", () => ({
  default: mail.verify,
  sendPasswordResetEmail: mail.reset,
  sendTwoFactorTokenEmail: mail.code,
}));
vi.mock("@neondatabase/serverless", () => ({
  Pool: class {
    end = async () => {};
  },
}));
vi.mock("drizzle-orm/neon-serverless", () => ({ drizzle: () => state.db }));

import { EmailRegister } from "@/server/actions/email-register";
import { emailSignIn } from "@/server/actions/email-signin";
import newPassword from "@/server/actions/new-password";
import { passwordReset } from "@/server/actions/password-reset";
import { settings } from "@/server/actions/settings";
import { verifyEmail } from "@/server/actions/verify-email";

let db: Db;
let close: () => Promise<void>;
let hash: string;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  state.db = db;
  hash = await bcrypt.hash("mat-khau-cu", 4);
});
afterAll(() => close());
beforeEach(async () => {
  for (const table of [users, emailTokens, passwordResetToken, twoFactorTokens]) {
    await db.delete(table);
  }
  vi.resetAllMocks();
  for (const send of Object.values(mail)) send.mockResolvedValue({ ok: true });
});

const addUser = async (values: Partial<typeof users.$inferInsert> = {}) => {
  const [user] = await db
    .insert(users)
    .values({
      email: "a@x.vn",
      password: hash,
      emailVerified: new Date(),
      ...values,
    })
    .returning();
  auth.mockResolvedValue({ user: { id: user.id, isOAuth: false } });
  return user;
};
const findUser = async (email = "a@x.vn") =>
  (await db.select().from(users).where(eq(users.email, email)))[0];

const VERIFY_FAILED = "Chưa gửi được email xác nhận. Bạn thử lại sau nhé.";
const CODE_FAILED = "Chưa gửi được mã đăng nhập. Bạn thử lại sau nhé.";
const RESET_SENT = "Nếu email có tài khoản, bạn sẽ nhận được link đặt lại mật khẩu.";
const login = { email: "a@x.vn", password: "mat-khau-cu" };

// Settings
test("settings không bao giờ đổi email", async () => {
  await addUser();
  await settings({ name: "Tên mới", email: "admin@x.vn" } as never);
  expect(await findUser()).toMatchObject({ name: "Tên mới" });
});

test.each([{ password: "plain-text-1" }, { newPassword: "plain-text-1" }])(
  "settings từ chối khi chỉ có %o",
  async (input) => {
    await addUser();
    const res = await settings(input);
    expect(JSON.stringify(res)).toContain("Bạn cần nhập cả mật khẩu");
    expect((await findUser()).password).toBe(hash);
  }
);

test("settings không đổi mật khẩu khi mật khẩu cũ sai", async () => {
  await addUser();
  const res = await settings({ password: "sai-mat-khau", newPassword: "mat-khau-moi" });
  expect(res?.data?.error).toBeTruthy();
  expect((await findUser()).password).toBe(hash);
});

test("settings không đặt mật khẩu cho tài khoản chưa có mật khẩu", async () => {
  await addUser({ password: null });
  const res = await settings({ password: "bat-ky-gi-1", newPassword: "mat-khau-moi" });
  expect(res?.data?.error).toBeTruthy();
  expect((await findUser()).password).toBeNull();
});

test("settings chỉ ghi hash của mật khẩu mới", async () => {
  await addUser();
  const res = await settings({ password: "mat-khau-cu", newPassword: "mat-khau-moi" });
  expect(res?.data?.success).toBeTruthy();
  const { password } = await findUser();
  expect(await bcrypt.compare("mat-khau-moi", password!)).toBe(true);
});

// Sign in
test("sai mật khẩu thì không gửi mã, không gửi email", async () => {
  await addUser({ twoFactorEnabled: true, emailVerified: null });
  const res = await emailSignIn({ ...login, password: "sai" });
  expect(res?.data?.error).toBeTruthy();
  expect(mail.code).not.toHaveBeenCalled();
  expect(mail.verify).not.toHaveBeenCalled();
  expect(signIn).not.toHaveBeenCalled();
});

test("chưa xác minh thì gửi lại link có token", async () => {
  await addUser({ emailVerified: null });
  const res = await emailSignIn(login);
  expect(res?.data?.success).toBeTruthy();
  const [row] = await db.select().from(emailTokens);
  expect(mail.verify).toHaveBeenCalledWith("a@x.vn", row.token);
  expect(signIn).not.toHaveBeenCalled();
});

test.each([
  ["xác minh", { emailVerified: null }, "verify", VERIFY_FAILED],
  ["mã 2 bước", { twoFactorEnabled: true }, "code", CODE_FAILED],
] as const)("không gửi được %s thì báo lỗi", async (_, values, sender, error) => {
  await addUser(values);
  mail[sender].mockResolvedValue({ ok: false });
  expect((await emailSignIn(login))?.data).toEqual({ error });
  expect(signIn).not.toHaveBeenCalled();
});

test("bật 2 bước: gửi mã rồi truyền code vào signIn", async () => {
  await addUser({ twoFactorEnabled: true });
  expect((await emailSignIn(login))?.data?.twoFactor).toBeTruthy();
  expect(signIn).not.toHaveBeenCalled();
  const [row] = await db.select().from(twoFactorTokens);
  await emailSignIn({ ...login, code: row.token });
  expect(signIn).toHaveBeenCalledWith("credentials", {
    ...login,
    code: row.token,
    redirectTo: "/",
  });
});

test("không bật 2 bước thì không truyền code", async () => {
  await addUser();
  await emailSignIn(login);
  expect(signIn).toHaveBeenCalledWith("credentials", { ...login, redirectTo: "/" });
});

// Register
const register = { email: "a@x.vn", password: "mat-khau-moi", name: "Bạn đọc" };

test("đăng ký: không gửi được email thì không báo thành công", async () => {
  mail.verify.mockResolvedValue({ ok: false });
  expect((await EmailRegister(register))?.data).toEqual({ error: VERIFY_FAILED });
  // A second try resends.
  expect((await EmailRegister(register))?.data).toEqual({ error: VERIFY_FAILED });
});

test("đăng ký lại email chưa xác minh thì dùng mật khẩu mới nhất", async () => {
  await addUser({ emailVerified: null });
  expect((await EmailRegister(register))?.data?.success).toBeTruthy();
  const { password } = await findUser();
  expect(await bcrypt.compare("mat-khau-moi", password!)).toBe(true);
});

test("đăng ký không đặt mật khẩu cho tài khoản Google/Github", async () => {
  await addUser({ emailVerified: null, password: null });
  expect((await EmailRegister(register))?.data?.error).toBeTruthy();
  expect((await findUser()).password).toBeNull();
  expect(mail.verify).not.toHaveBeenCalled();
});

// Verify
test("verifyEmail nhận token", async () => {
  await addUser({ emailVerified: null });
  await emailSignIn(login);
  const [row] = await db.select().from(emailTokens);
  expect((await verifyEmail({ token: "a@x.vn" }))?.data?.error).toBeTruthy();
  expect((await verifyEmail({ token: row.token }))?.data?.success).toBeTruthy();
  expect((await findUser()).emailVerified).toBeInstanceOf(Date);
});

// Password reset
test.each([
  ["không có tài khoản", async () => {}],
  ["có tài khoản", async () => void (await addUser())],
  [
    "gửi lỗi",
    async () => {
      await addUser();
      mail.reset.mockResolvedValue({ ok: false });
    },
  ],
  [
    "gửi ném lỗi",
    async () => {
      await addUser();
      mail.reset.mockRejectedValue(new Error("network"));
    },
  ],
])("quên mật khẩu luôn trả cùng một câu: %s", async (_, arrange) => {
  await arrange();
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await passwordReset({ email: "a@x.vn" }))?.data).toEqual({ success: RESET_SENT });
});

test("không có tài khoản thì không tạo token", async () => {
  await passwordReset({ email: "a@x.vn" });
  expect(await db.select().from(passwordResetToken)).toEqual([]);
  expect(mail.reset).not.toHaveBeenCalled();
});

test("link đặt lại mật khẩu chỉ dùng một lần", async () => {
  await addUser();
  await passwordReset({ email: "a@x.vn" });
  const [{ token }] = await db.select().from(passwordResetToken);
  const first = await newPassword({ password: "mat-khau-moi", token });
  expect(first?.data?.success).toBeTruthy();
  const second = await newPassword({ password: "mat-khau-khac", token });
  expect(second?.data?.error).toBeTruthy();
  const { password } = await findUser();
  expect(await bcrypt.compare("mat-khau-moi", password!)).toBe(true);
});

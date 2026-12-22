import bcrypt from "bcrypt";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { createTwoFactorCode } from "@/server/auth-tokens";
import type { Db } from "@/server/db-types";
import { twoFactorTokens, users } from "@/server/schema";
import { createTestDb } from "./helpers/db";

const state = vi.hoisted(() => ({ db: undefined as unknown, config: undefined as any }));

vi.mock("@/server", () => ({
  get db() {
    return state.db;
  },
}));
vi.mock("next-auth", () => ({
  default: (config: unknown) => {
    state.config = config;
    return {};
  },
}));
vi.mock("@auth/drizzle-adapter", () => ({ DrizzleAdapter: () => ({}) }));
vi.mock("next-auth/providers/google", () => ({ default: (o: object) => ({ id: "google", ...o }) }));
vi.mock("next-auth/providers/github", () => ({ default: (o: object) => ({ id: "github", ...o }) }));

import "@/server/auth";

let db: Db;
let close: () => Promise<void>;
let hash: string;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  state.db = db;
  hash = await bcrypt.hash("mat-khau", 4);
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(users);
});

const addUser = (values: Partial<typeof users.$inferInsert> = {}) =>
  db.insert(users).values({
    email: "a@x.vn",
    password: hash,
    emailVerified: new Date(),
    ...values,
  });
const authorize = (extra: object = {}) =>
  state.config.providers[2].options.authorize({
    email: "a@x.vn",
    password: "mat-khau",
    ...extra,
  });

test("không tự nối tài khoản theo email", () => {
  for (const provider of state.config.providers) {
    expect(provider.allowDangerousEmailAccountLinking).toBeFalsy();
  }
  expect(state.config.pages.signIn).toBe("/auth/login");
});

test("email đã xác minh và đúng mật khẩu thì đăng nhập", async () => {
  await addUser();
  expect(await authorize()).toMatchObject({ email: "a@x.vn" });
  expect(await authorize({ password: "sai" })).toBeNull();
});

test("chưa xác minh email thì từ chối", async () => {
  await addUser({ emailVerified: null });
  expect(await authorize()).toBeNull();
});

test("bật 2 bước thì cần mã đúng, dùng một lần", async () => {
  await addUser({ twoFactorEnabled: true });
  const code = await createTwoFactorCode(db, "a@x.vn");
  expect(await authorize()).toBeNull();
  expect(await authorize({ code })).toMatchObject({ email: "a@x.vn" });
  expect(await authorize({ code })).toBeNull();
});

test("mã 2 bước sai thì mã đã gửi không còn dùng được", async () => {
  await addUser({ twoFactorEnabled: true });
  const code = await createTwoFactorCode(db, "a@x.vn");
  // A wrong password must not touch the code.
  expect(await authorize({ password: "sai", code: "000000" })).toBeNull();
  expect(await db.select().from(twoFactorTokens)).toHaveLength(1);
  expect(await authorize({ code: "000000" })).toBeNull();
  expect(await authorize({ code })).toBeNull();
});

const jwt = (sub: string) =>
  state.config.callbacks.jwt({ token: { sub, role: "admin" } });

test("tài khoản đã xóa thì phiên đăng nhập kết thúc", async () => {
  expect(await jwt("khong-con")).toBeNull();
});

test("đọc database lỗi thì giữ phiên nhưng không giữ quyền admin", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  state.db = {
    query: {
      users: {
        findFirst: async () => {
          throw new Error("network");
        },
      },
    },
  };
  try {
    expect(await jwt("u1")).toEqual({ sub: "u1", role: "user" });
  } finally {
    state.db = db;
    vi.restoreAllMocks();
  }
});

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { z } from "zod";

const authMock = vi.hoisted(() => vi.fn());
const findProduct = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth", () => ({ auth: authMock }));
vi.mock("@/server", () => ({
  db: { query: { Product: { findFirst: findProduct } } },
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

import { ourFileRouter } from "@/app/api/uploadthing/core";
import { getProduct } from "@/app/dashboard/add-product/get-product";
import { requireAdmin } from "@/server/require-admin";
import {
  ActionError,
  adminAction,
  publicAction,
  userAction,
} from "@/server/safe-action";

const user = { user: { id: "u1", role: "user", email: "a@b.vn" } };
const admin = { user: { id: "u2", role: "admin", email: "c@d.vn" } };

beforeEach(() => {
  authMock.mockReset();
  findProduct.mockReset();
});

afterEach(() => vi.restoreAllMocks());

describe("safe action", () => {
  test.each([
    [null, "Bạn cần đăng nhập"],
    [{ user: { id: "u1", role: "user" } }, "Bạn không có quyền làm việc này"],
  ])("adminAction từ chối %o", async (session, message) => {
    authMock.mockResolvedValue(session);
    const run = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await adminAction.schema(z.object({})).action(run)({});
    expect(res?.serverError).toBe(message);
    expect(run).not.toHaveBeenCalled();
  });

  test("userAction từ chối người chưa đăng nhập", async () => {
    authMock.mockResolvedValue(null);
    const run = vi.fn();
    const res = await userAction.schema(z.object({})).action(run)({});
    expect(res?.serverError).toBe("Bạn cần đăng nhập");
    expect(run).not.toHaveBeenCalled();
  });

  test.each([
    ["userAction", userAction, user],
    ["adminAction", adminAction, admin],
  ])("%s đưa userId, role, email vào ctx", async (_, client, session) => {
    authMock.mockResolvedValue(session);
    const res = await client.schema(z.object({})).action(async ({ ctx }) => ctx)({});
    expect(res?.data).toEqual({
      userId: session.user.id,
      role: session.user.role,
      email: session.user.email,
    });
  });

  test("ActionError trả đúng message và không ghi log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await publicAction.schema(z.object({})).action(async () => {
      throw new ActionError("Hết hàng");
    })({});
    expect(res?.serverError).toBe("Hết hàng");
    expect(log).not.toHaveBeenCalled();
  });

  test("lỗi khác được ghi log và không lộ ra ngoài", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await publicAction.schema(z.object({})).action(async () => {
      throw new Error("connection refused");
    })({});
    expect(res?.serverError).toBe("Có lỗi xảy ra. Bạn thử lại nhé.");
    expect(JSON.stringify(log.mock.calls)).toContain("connection refused");
  });
});

describe("requireAdmin", () => {
  test.each([
    ["chưa đăng nhập", null, "redirect:/auth/login"],
    ["không phải admin", user, "redirect:/dashboard/settings"],
  ])("%s thì chuyển trang", async (_, session, target) => {
    authMock.mockResolvedValue(session);
    await expect(requireAdmin()).rejects.toThrow(target);
  });

  test("admin thì nhận session", async () => {
    authMock.mockResolvedValue(admin);
    expect(await requireAdmin()).toBe(admin);
  });

  test("getProduct không đọc database khi không phải admin", async () => {
    authMock.mockResolvedValue(user);
    await expect(getProduct(1)).rejects.toThrow("redirect:/dashboard/settings");
    expect(findProduct).not.toHaveBeenCalled();
  });
});

describe("uploadthing", () => {
  const run = (
    route: keyof typeof ourFileRouter,
    files: { name: string }[] = [],
  ) =>
    (ourFileRouter[route]._def.middleware as (opts: object) => Promise<unknown>)({
      files,
    });

  test.each([
    ["variantUploader", admin],
    ["avatarUploader", user],
  ] as const)("%s từ chối file SVG", async (route, session) => {
    authMock.mockResolvedValue(session);
    await expect(run(route, [{ name: "mat.svg" }])).rejects.toThrow("mat.svg");
  });

  test.each([
    ["variantUploader", null],
    ["variantUploader", user],
    ["categoryUploader", null],
    ["categoryUploader", user],
    ["avatarUploader", null],
  ] as const)("%s từ chối %o", async (route, session) => {
    authMock.mockResolvedValue(session);
    await expect(run(route)).rejects.toThrow("Unauthorized");
  });

  test.each([
    ["variantUploader", admin],
    ["categoryUploader", admin],
    ["avatarUploader", user],
  ] as const)("%s cho phép %o", async (route, session) => {
    authMock.mockResolvedValue(session);
    await expect(run(route)).resolves.toEqual({ userId: session.user.id });
  });
});

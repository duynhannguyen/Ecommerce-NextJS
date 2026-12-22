import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename } from "node:path";
import { expect, test } from "vitest";

// Reads the source so that a forgotten guard fails the build.
const root = fileURLToPath(new URL("../", import.meta.url));
const read = (path: string) => readFileSync(root + path, "utf8");
const sources = ["app", "components", "lib", "server", "types"].flatMap((dir) =>
  (readdirSync(root + dir, { recursive: true }) as string[])
    .map((file) => `${dir}/${file.replaceAll("\\", "/")}`)
    .filter((file) => /\.tsx?$/.test(file))
);
const filesContaining = (text: string) =>
  sources.filter((file) => read(file).includes(text));
const useServer = /^\s*["']use server["']/m;

const PUBLIC = ["email-signin", "email-register", "password-reset", "new-password", "verify-email", "get-cart-quote"];
const ADMIN = ["create-product", "create-variant", "delete-product", "delete-variant", "add-discount-code", "delete-code", "toggle-active-code"];
const ADMIN_PAGES = ["analytics", "products", "coupon", "coupon/create-coupon", "add-product"];

test("chỉ safe-action.ts tạo client", () =>
  expect(filesContaining("createSafeActionClient")).toEqual(["server/safe-action.ts"]));

test.each(ADMIN)("%s dùng adminAction", (f) =>
  expect(read(`server/actions/${f}.ts`)).toMatch(/= adminAction\b/));

test("file dùng publicAction phải nằm trong danh sách", () => {
  const names = filesContaining("publicAction")
    .filter((file) => file !== "server/safe-action.ts")
    .map((file) => basename(file, ".ts"));
  expect(names.filter((name) => !PUBLIC.includes(name))).toEqual([]);
});

test.each(ADMIN_PAGES)("trang %s gọi requireAdmin và không phải server action", (page) => {
  const code = read(`app/dashboard/${page}/page.tsx`);
  expect(code).toContain("await requireAdmin()");
  expect(code).not.toMatch(useServer);
});

test("email.ts chỉ chạy trên server và không phải server action", () => {
  const code = read("server/actions/email.ts");
  expect(code).not.toMatch(useServer);
  expect(code).toMatch(/^import "server-only";/m);
});

const serverFiles = () => sources.filter((file) => useServer.test(read(file)));
// Server functions that are not safe actions. Each one checks access itself.
const UNWRAPPED: Record<string, string> = {
  "app/dashboard/add-product/get-product.ts": "await requireAdmin()",
};
const client = /= (publicAction|userAction|adminAction)\b/;

test("mỗi file 'use server' dùng một safe action client", () => {
  const bad = serverFiles().filter((file) => {
    if (file in UNWRAPPED) return false;
    const code = read(file);
    const exported = code.match(/^export (const|let|var|async function|function) .*$/gm) ?? [];
    return (
      !client.test(code) ||
      exported.some((line) => !/= (publicAction|userAction|adminAction)\b/.test(line))
    );
  });
  expect(bad).toEqual([]);
});

test.each(Object.entries(UNWRAPPED))("ngoại lệ %s tự kiểm tra quyền", (file, check) =>
  expect(read(file)).toContain(check));

test("không file 'use server' nào export hàm trả token", () =>
  expect(
    serverFiles().filter(
      (f) =>
        read(f).includes("auth-tokens") &&
        /export (const|async function) (get|find|create|generate).*Token/.test(read(f))
    )
  ).toEqual([]));

test("auth-tokens chỉ chạy trên server và không phải server action", () => {
  const code = read("server/auth-tokens.ts");
  expect(code).not.toMatch(useServer);
  expect(code).toMatch(/^import "server-only";/);
});

test("link trong email mang token đã mã hóa", () => {
  const code = read("server/actions/email.ts");
  expect(code).toContain("new-verification?token=${encodeURIComponent(token)}");
  expect(code).toContain("new-password?token=${encodeURIComponent(token)}");
});

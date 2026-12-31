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

const PUBLIC = ["email-signin", "email-register", "password-reset", "new-password", "verify-email", "get-cart-quote", "enter-town"];
const ADMIN = ["create-product", "create-variant", "delete-product", "delete-variant", "add-discount-code", "delete-code", "toggle-active-code", "set-stock", "set-hidden", "set-order-status", "save-category", "delete-category", "reorder-categories", "save-banner", "delete-banner", "toggle-banner", "reorder-banners", "save-reward-setting"];
const ADMIN_PAGES = ["analytics", "products", "coupon", "coupon/create-coupon", "add-product", "manage-orders", "categories", "banners", "town"];

test("chỉ safe-action.ts tạo client", () =>
  expect(filesContaining("createSafeActionClient")).toEqual(["server/safe-action.ts"]));

test.each(ADMIN)("%s dùng adminAction", (f) =>
  expect(read(`server/actions/${f}.ts`)).toMatch(/= adminAction\b/));

test("place-order dùng userAction: chỉ người đăng nhập đặt được", () =>
  expect(read("server/actions/place-order.ts")).toMatch(/= userAction\b/));

test("việc trong phố dùng userAction: chỉ người đăng nhập đổi được phòng", () => {
  const code = read("server/actions/town.ts");
  expect(code.match(/= \w+Action\b/g)).toEqual(
    code.match(/^const /gm)!.map(() => "= userAction"),
  );
});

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
const CLIENT = "(publicAction|userAction|adminAction)\\b";

/** Export statements of a "use server" file that are not a safe action. */
const unguardedExports = (code: string) =>
  [...code.matchAll(/^[ \t]*export\b.*$/gm)]
    .filter(({ index }) => {
      const statement = code.slice(index).trimStart();
      if (/^export (type|interface)\b/.test(statement)) return false;
      // Not "export const x = adminAction...": Next.js 14 then makes the handler
      // inside it a second endpoint, which skips the schema and the role check.
      const name = statement.match(
        /^export (?:default (\w+)|\{ (\w+) \})\s*;/
      )?.slice(1).find(Boolean);
      return !(name && new RegExp(`\\bconst ${name}\\s*=\\s*${CLIENT}`).test(code));
    })
    .map(([line]) => line.trim());

test.each([
  "export default async function helper() {}",
  "export default async () => {};",
  "export { helper };",
  "export { helper as action };",
  'export * from "./tokens";',
  "export async function helper() {}",
  "export const helper = async () => {};",
  "const helper = async () => {};\nexport default helper;",
  "const helper = async () => {};\nexport { helper };",
  "export const a = adminAction.schema(s).action(async () => {});",
])("không cho export %j", (code) =>
  expect(unguardedExports(code)).toHaveLength(1));

test.each([
  "const a = publicAction.schema(s).action(run);\nexport { a };",
  "const newPassword = publicAction\n  .schema(s);\nexport default newPassword;",
  "export type Result = { error?: string };",
])("cho phép export %j", (code) => expect(unguardedExports(code)).toEqual([]));

test("mỗi file 'use server' chỉ export safe action", () => {
  const bad = serverFiles()
    .filter((file) => !(file in UNWRAPPED))
    .flatMap((file) => unguardedExports(read(file)).map((line) => `${file}: ${line}`));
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

test("database logger tắt: nó in token và hash", () =>
  expect(read("server/index.ts")).toMatch(/logger: false/));

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const fetchMock = vi.fn(async (_url: string, _init: RequestInit) =>
  Response.json({ fields: [], rows: [], rowCount: 0, command: "SELECT" })
);

beforeEach(() => {
  vi.resetModules();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("POSTGRES_URL", "postgresql://u:p@ep-test.neon.test/shop");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("db luôn đọc database, không để Next.js giữ kết quả cũ", async () => {
  const { db } = await import("@/server");
  const { orders } = await import("@/server/schema");
  await db.select().from(orders);
  await db.query.orders.findMany();

  expect(fetchMock).toHaveBeenCalledTimes(2);
  for (const [, init] of fetchMock.mock.calls) {
    expect(init.cache).toBe("no-store");
  }
});

test("pageDb để trang quyết định, nếu không trang sẽ thành động", async () => {
  const { pageDb } = await import("@/server");
  await pageDb.query.orders.findMany();
  expect(fetchMock.mock.calls[0][1].cache).toBeUndefined();
});

test("headerDb giữ kết quả 60 giây, trang không có revalidate vẫn mới", async () => {
  const { headerDb } = await import("@/server");
  await headerDb.query.orders.findMany();
  expect(fetchMock.mock.calls[0][1]).toMatchObject({
    next: { revalidate: 60 },
  });
});

/** The files that name this client. */
const usersOf = (client: string) =>
  ["app", "components", "server", "lib"]
    .flatMap((dir) =>
      readdirSync(dir, { recursive: true, encoding: "utf8" }).map((file) =>
        join(dir, file).replaceAll("\\", "/")
      )
    )
    .filter((file) => /\.tsx?$/.test(file) && file !== "server/index.ts")
    .filter((file) => readFileSync(file, "utf8").includes(client))
    .sort();

test("chỉ phần có trên mọi trang (header, footer, 404) dùng headerDb", () => {
  // The root layout reads the categories on every page, static or dynamic.
  expect(usersOf("headerDb")).toEqual(["server/catalog/nav.ts"]);
});

test("chỉ trang có revalidate dùng pageDb", () => {
  expect(usersOf("pageDb")).toEqual([
    "app/categories/[slug]/page.tsx",
    "app/flash-sale/page.tsx",
    "app/page.tsx",
    "app/product/[slug]/page.tsx",
    "app/sitemap.ts",
    "app/town/page.tsx",
  ]);
});

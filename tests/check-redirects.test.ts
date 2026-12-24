import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  checkRedirects,
  listTargets,
  parseIdFile,
  readCheckArgs,
} from "@/scripts/lib/check-redirects";
import { Product, productVariants } from "@/server/schema";
import { eq } from "drizzle-orm";
import { createTestDb } from "./helpers/db";
import { seedShop } from "./helpers/seed";

type Answer = { status: number; location?: string; body?: string };

let server: Server;
let base: string;
let routes: Record<string, Answer>;
let lines: string[];

const page = (text: string, canonical = "/san-pham/so-tay") =>
  `<html><head><link rel="canonical" href="https://shop.test${canonical}"/></head><body><p>${text}</p></body></html>`;

const redirect = (id: number) => ({
  status: 308,
  location: `/san-pham/so-tay?phan-loai=${id}`,
});

beforeEach(async () => {
  lines = [];
  routes = {
    "/products/1": redirect(1),
    "/san-pham/so-tay?phan-loai=1": { status: 200, body: page("M&#x27;u xanh") },
    "/products/999999999": { status: 404 },
  };
  server = createServer((req, res) => {
    const answer = routes[req.url!] ?? { status: 500 };
    res.writeHead(
      answer.status,
      answer.location ? { location: answer.location } : {},
    );
    res.end(answer.body ?? "");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await new Promise((done) => server.close(done));
});

const run = (name: string | null = "M'u xanh") =>
  checkRedirects(base, [{ id: 1, name }], (line) => lines.push(line));

test("passes when the old address leads to the right page", async () => {
  expect(await run()).toBe(true);
  expect(lines).toContain("Link cũ đúng: 1/1");
});

test.each<[string, string, Answer]>([
  ["a 307 redirect", "/products/1", { ...redirect(1), status: 307 }],
  ["a 200 answer", "/products/1", { status: 200, body: page("M'u xanh") }],
  ["another variant", "/products/1", redirect(2)],
  ["a missing target", "/san-pham/so-tay?phan-loai=1", { status: 404 }],
  [
    "a second redirect",
    "/san-pham/so-tay?phan-loai=1",
    { status: 308, location: "/" },
  ],
  [
    "a canonical of another page",
    "/san-pham/so-tay?phan-loai=1",
    { status: 200, body: page("M'u xanh", "/san-pham/but") },
  ],
  [
    "a canonical with the variant",
    "/san-pham/so-tay?phan-loai=1",
    { status: 200, body: page("M'u xanh", "/san-pham/so-tay?phan-loai=1") },
  ],
  [
    "a name that is only in a script",
    "/san-pham/so-tay?phan-loai=1",
    { status: 200, body: page("<script>\"M'u xanh\"</script>") },
  ],
  ["an unknown id that is found", "/products/999999999", redirect(1)],
])("fails on %s", async (_case, path, answer) => {
  routes[path] = answer;

  expect(await run()).toBe(false);
});

test("skips the name of a hidden variant", async () => {
  routes["/san-pham/so-tay?phan-loai=1"] = { status: 200, body: page("-") };

  expect(await run(null)).toBe(true);
});

test("an empty list is a failure", async () => {
  expect(await checkRedirects(base, [], (line) => lines.push(line))).toBe(false);
});

test("a server that does not answer is a failure", async () => {
  const gone = "http://127.0.0.1:1";

  expect(
    await checkRedirects(gone, [{ id: 1, name: null }], (line) =>
      lines.push(line),
    ),
  ).toBe(false);
});

test("reads the arguments", () => {
  expect(readCheckArgs(["http://localhost:3000/"])).toEqual({
    base: "http://localhost:3000",
    file: undefined,
  });
  expect(() => readCheckArgs([])).toThrow();
  expect(() => readCheckArgs(["localhost"])).toThrow();
  expect(() => readCheckArgs(["http://a.test", "f", "x"])).toThrow();
});

test("reads a file of ids", () => {
  expect(parseIdFile("12 Màu Hồng\r\n\n13\n")).toEqual([
    { id: 12, name: "Màu Hồng" },
    { id: 13, name: null },
  ]);
  expect(() => parseIdFile("abc")).toThrow();
});

test("lists the variants of the products that are not hidden", async () => {
  const t = await createTestDb();
  try {
    const shop = await seedShop(t.db);
    await t.db
      .update(productVariants)
      .set({ hidden: true })
      .where(eq(productVariants.id, shop.variants.soLimited));

    const targets = await listTargets(t.db);
    const hidden = targets.find(({ id }) => id === shop.variants.soLimited);
    expect(hidden).toEqual({ id: shop.variants.soLimited, name: null });
    expect(targets.length).toBeGreaterThan(1);

    await t.db.update(Product).set({ hidden: true });
    expect(await listTargets(t.db)).toEqual([]);
  } finally {
    await t.close();
  }
});

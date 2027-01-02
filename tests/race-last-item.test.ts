import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { raceLastItem, readRaceConfig } from "@/scripts/lib/race-last-item";
import type { Db } from "@/server/db-types";
import type { OrderDeps } from "@/server/orders/deps";
import {
  flashSale,
  flashSaleItem,
  orderProduct,
  orders,
  Product,
  productVariants,
  users,
} from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

let t: Awaited<ReturnType<typeof createTestDb>>;
let stripe: ReturnType<typeof fakeStripe>;
let lines: string[];
let d: OrderDeps;
const now = new Date("2026-12-22T10:00:00Z");

beforeEach(async () => {
  t = await createTestDb();
  await seedShop(t.db);
  stripe = fakeStripe();
  lines = [];
  d = { db: t.db, tx: t.tx, stripe, now: () => now };
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const run = (deps: OrderDeps = d) =>
  raceLastItem(deps, { runId: "r1", print: (line) => lines.push(line) });

const everything = async () => ({
  users: await t.db.select().from(users),
  products: await t.db.select().from(Product),
  variants: await t.db.select().from(productVariants),
  orders: await t.db.select().from(orders),
  items: await t.db.select().from(orderProduct),
});

const waitingOrder = (expiresAt: Date) =>
  t.db.insert(orders).values({
    userId: "u1",
    total: 26000,
    amount: 26000,
    status: "awaiting_payment",
    expiresAt,
  });

test("10 người mua món cuối: 1 thành công, 9 hết hàng, rồi dọn sạch", async () => {
  await waitingOrder(new Date(now.getTime() + 60_000));
  const before = await everything();

  expect(await run()).toBe(true);

  expect(lines).toContain("1 thành công, 9 hết hàng, tồn 0");
  expect(stripe.intents.size).toBe(1);
  expect(await everything()).toEqual(before);
});

test("--slots: 10 người mua 3 suất: đúng 3 thành công, rồi dọn sạch", async () => {
  await waitingOrder(new Date(now.getTime() + 60_000));
  const before = await everything();

  expect(
    await raceLastItem(d, {
      runId: "r1",
      print: (line) => lines.push(line),
      slots: true,
    }),
  ).toBe(true);

  expect(lines).toContain("3 thành công, 7 hết suất, đã giữ 3, tồn 7");
  expect(await everything()).toEqual(before);
  expect(await t.db.select().from(flashSale)).toHaveLength(0);
  expect(await t.db.select().from(flashSaleItem)).toHaveLength(0);
});

test("còn đơn chờ đã hết hạn thì không chạy và không ghi gì", async () => {
  await waitingOrder(now);
  const before = await everything();

  await expect(run()).rejects.toThrow("1 đơn chờ thanh toán đã hết hạn");

  expect(await everything()).toEqual(before);
});

test("kết quả khác thì báo sai, in từng lời nhắn và vẫn dọn", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const before = await everything();
  stripe.failures.create = 1;

  expect(await run()).toBe(false);

  expect(lines.join("\n")).toContain("Chưa kết nối được cổng thanh toán");
  expect(await everything()).toEqual(before);
});

test("placeOrder ném lỗi thì báo sai, không in nội dung lỗi và vẫn dọn", async () => {
  const before = await everything();
  const tx: OrderDeps["tx"] = async () => {
    throw new TypeError("secret detail");
  };

  expect(await run({ ...d, tx })).toBe(false);

  expect(lines.join("\n")).toContain("TypeError");
  expect(lines.join("\n")).not.toContain("secret detail");
  expect(await everything()).toEqual(before);
});

test("dọn lỗi thì in những gì còn lại", async () => {
  const db: Db = Object.create(t.db);
  db.delete = ((table: unknown) => {
    if (table === Product) throw new Error("boom");
    return t.db.delete(table as typeof Product);
  }) as Db["delete"];

  expect(await run({ ...d, db })).toBe(false);

  const [left] = (await t.db.select().from(Product)).filter(
    (row) => row.title === "[TEST] race r1",
  );
  expect(lines.join("\n")).toContain(`sản phẩm ${left.id}`);
  expect(lines.join("\n")).toContain("race-r1-0");
});

describe("cấu hình", () => {
  const url = (host: string) => `postgres://u:secret@${host}/db`;
  const env = { POSTGRES_URL: url("ep-dev-pooler.ap.aws.neon.tech") };
  const dotenv = `POSTGRES_URL="${url("ep-prod.ap.aws.neon.tech")}"\n`;

  test("nhận URL khác endpoint production", () => {
    expect(readRaceConfig([], env, dotenv)).toEqual({
      url: env.POSTGRES_URL,
      host: "ep-dev.ap.aws.neon.tech",
      slots: false,
    });
  });

  test("--slots bật chế độ tranh suất", () => {
    expect(readRaceConfig(["--slots"], env, dotenv).slots).toBe(true);
  });

  test.each([
    "ep-prod.ap.aws.neon.tech",
    "ep-prod-pooler.ap.aws.neon.tech",
    "EP-PROD.ap.aws.neon.tech:5432",
  ])("từ chối endpoint trùng với .env: %s", (host) => {
    expect(() =>
      readRaceConfig([], { POSTGRES_URL: url(host) }, dotenv),
    ).toThrow("trùng");
  });

  test.each([
    ["không có .env", null],
    [".env không có POSTGRES_URL", "OTHER=1\n"],
    [".env có giá trị rỗng", "POSTGRES_URL=\n"],
    [".env có URL hỏng", "POSTGRES_URL=secret\n"],
  ])("%s thì dừng", (_, file) => {
    expect(() => readRaceConfig([], env, file)).toThrow(".env");
  });

  test("thiếu POSTGRES_URL thì dừng", () => {
    expect(() => readRaceConfig([], {}, dotenv)).toThrow("POSTGRES_URL");
  });

  test("tham số lạ thì dừng", () => {
    expect(() => readRaceConfig(["--apply"], env, dotenv)).toThrow("--apply");
  });
});

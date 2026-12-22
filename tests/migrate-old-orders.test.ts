import { asc } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  migrateOldOrders,
  readMigrateConfig,
} from "@/scripts/lib/migrate-old-orders";
import { discountCode, orders, productVariants } from "@/server/schema";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";
import { seedShop } from "./helpers/seed";

let t: Awaited<ReturnType<typeof createTestDb>>;
let stripe: ReturnType<typeof fakeStripe>;
let lines: string[];

beforeEach(async () => {
  t = await createTestDb();
  await seedShop(t.db);
  stripe = fakeStripe();
  lines = [];
});
afterEach(async () => {
  vi.restoreAllMocks();
  await t.close();
});

const created = new Date("2024-08-01T00:00:00Z");

async function oldOrder(status: string, paymentIntentId: string | null) {
  const [row] = await t.db
    .insert(orders)
    .values({ userId: "u1", total: 26000, status, paymentIntentId, created })
    .returning();
  return row.id;
}

async function intent(status: string) {
  const { id } = await stripe.create({
    amount: 26000,
    orderId: stripe.intents.size + 100,
    idempotencyKey: "k",
  });
  stripe.setStatus(id, status);
  return id;
}

const run = (apply: boolean) =>
  migrateOldOrders(
    { db: t.db, stripe, print: (line) => lines.push(line) },
    { apply },
  );
const rows = () => t.db.select().from(orders).orderBy(asc(orders.id));
const statuses = async () => (await rows()).map((row) => row.status);

/** One row for each rule, in this order. */
async function oldShop() {
  await oldOrder("succeeded", "pi_gone_a");
  await oldOrder("pending", await intent("succeeded"));
  await oldOrder("pending", await intent("requires_payment_method"));
  await oldOrder("pending", await intent("canceled"));
  await oldOrder("pending", await intent("processing"));
  await oldOrder("pending", await intent("requires_capture"));
  await oldOrder("pending", "pi_gone_b");
  await oldOrder("pending", null);
  await oldOrder("shipping", "pi_gone_c");
}
const BEFORE = [
  "succeeded",
  ...Array(7).fill("pending"),
  "shipping",
] as string[];
const AFTER = [
  "paid",
  "paid",
  "expired",
  "expired",
  "pending",
  "pending",
  "pending",
  "pending",
  "shipping",
];

test("xem trước in bảng và không ghi gì", async () => {
  await oldShop();
  const before = await rows();

  expect(await run(false)).toEqual({ planned: 4, changed: 0 });

  expect(await rows()).toEqual(before);
  expect(lines[0]).toBe(
    "id | trạng thái cũ | trạng thái Stripe | trạng thái mới",
  );
  expect(lines).toContain("1 | succeeded | - | paid");
  expect(lines).toContain("2 | pending | succeeded | paid");
  expect(lines).toContain("3 | pending | requires_payment_method | expired");
  expect(lines).toContain("5 | pending | processing | giữ nguyên (chưa rõ)");
  expect(lines).toContain(
    "7 | pending | không tìm thấy | giữ nguyên (không tìm thấy PaymentIntent)",
  );
  expect(lines).toContain(
    "8 | pending | - | giữ nguyên (đơn không có PaymentIntent)",
  );
  // The "shipping" order is not looked at.
  expect(lines.filter((line) => /^\d+ \|/.test(line))).toHaveLength(8);
  expect(lines.at(-1)).toContain("4 đơn sẽ đổi");
});

test("--apply ghi đúng trạng thái, lần hai báo 0 thay đổi", async () => {
  await oldShop();
  const stock = await t.db.select().from(productVariants);
  const coupons = await t.db.select().from(discountCode);

  expect(await run(true)).toEqual({ planned: 4, changed: 4 });

  expect(await statuses()).toEqual(AFTER);
  const after = await rows();
  expect(after[1].receiptURL).toBe("https://stripe.test/receipt/pi_100");
  expect(after[2].receiptURL).toBeNull();
  expect(
    after.every((row) => row.created?.getTime() === created.getTime()),
  ).toBe(true);
  expect(await t.db.select().from(productVariants)).toEqual(stock);
  expect(await t.db.select().from(discountCode)).toEqual(coupons);

  lines = [];
  expect(await run(true)).toEqual({ planned: 0, changed: 0 });
  expect(lines.at(-1)).toBe("Đã ghi: 0 thay đổi.");
});

test("đơn đã đổi trạng thái sau khi đọc thì không bị ghi đè", async () => {
  const id = await oldOrder("pending", await intent("canceled"));
  stripe.hooks.get = () => t.db.update(orders).set({ status: "paid" });

  expect(await run(true)).toEqual({ planned: 1, changed: 0 });
  expect(await statuses()).toEqual(["paid"]);
  expect(id).toBe(1);
});

test("Stripe lỗi khác not found thì dừng trước khi ghi", async () => {
  await oldOrder("succeeded", "pi_gone");
  await oldOrder("pending", await intent("canceled"));
  stripe.failures.get = 1;

  await expect(run(true)).rejects.toThrow("Stripe get failed");

  expect(await statuses()).toEqual(BEFORE.slice(0, 2));
});

describe("cấu hình", () => {
  const env = {
    MIGRATE_URL: "postgres://u:secret@ep-a-pooler.ap.aws.neon.tech/db",
    STRIPE_SECRET_KEY: "sk_test_secret",
  };

  test("mặc định là xem trước, chỉ --apply mới ghi", () => {
    expect(readMigrateConfig([], env)).toEqual({
      url: env.MIGRATE_URL,
      host: "ep-a.ap.aws.neon.tech",
      apply: false,
      keyMode: "test",
    });
    expect(readMigrateConfig(["--apply"], env).apply).toBe(true);
    expect(
      readMigrateConfig([], { ...env, STRIPE_SECRET_KEY: "sk_live_x" }).keyMode,
    ).toBe("live");
  });

  test.each([["--aply"], ["--apply=true"], ["apply"]])(
    "tham số lạ %s thì dừng",
    (arg) => {
      expect(() => readMigrateConfig(["--apply", arg], env)).toThrow(arg);
    },
  );

  test("thiếu biến thì dừng, không dùng database mặc định", () => {
    expect(() =>
      readMigrateConfig([], {
        ...env,
        MIGRATE_URL: undefined,
        POSTGRES_URL: env.MIGRATE_URL,
      } as never),
    ).toThrow("MIGRATE_URL");
    expect(() =>
      readMigrateConfig([], { ...env, STRIPE_SECRET_KEY: "" }),
    ).toThrow("STRIPE_SECRET_KEY");
  });

  test("URL hỏng thì dừng và không in URL", () => {
    expect(() =>
      readMigrateConfig([], { ...env, MIGRATE_URL: "secret-not-a-url" }),
    ).toThrow(/^(?!.*secret)/);
  });
});

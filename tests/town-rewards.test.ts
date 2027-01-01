import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { and, eq, isNotNull } from "drizzle-orm";
import OrderSummary from "@/components/checkout/order-summary";
import { computeQuote } from "@/lib/pricing/quote";
import { inCollection } from "@/lib/town/decorations";
import type { Milestone } from "@/lib/town/rewards";
import {
  accounts,
  craneClaims,
  decorationsOwned,
  discountCode,
  discountCodeOrder,
  orderProduct,
  orders,
  Product,
  productVariants,
  questClaims,
  rewardClaims,
  rewardSettings,
  users,
  variantsImages,
} from "@/server/schema";
import { getProductBySlug } from "@/server/catalog/queries";
import { loadQuote } from "@/server/orders/load-quote";
import { placeOrder } from "@/server/orders/place";
import { releaseOrder } from "@/server/orders/release";
import {
  claimReward,
  listIssuedCodes,
  listMyCodes,
  listRewards,
  readRewardReport,
} from "@/server/town/rewards";
import { createTestDb } from "./helpers/db";
import { fakeStripe } from "./helpers/fake-stripe";

const auth = vi.hoisted(() => vi.fn());
const holder = vi.hoisted(() => ({ db: {} as unknown }));
vi.mock("@/server/auth", () => ({ auth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;
let now = new Date();
const deps = () => ({ db: t.db, tx: t.tx, now: () => now });
const claim = (userId = "u1", milestone: Milestone = "first-trip") =>
  claimReward(deps(), userId, milestone);
const turnOn = (extra: Partial<typeof rewardSettings.$inferInsert> = {}) =>
  t.db.update(rewardSettings).set({ active: true, ...extra });
/** A crane and a quest: the first milestone. */
const walk = async (userId: string) => {
  await t.db.insert(craneClaims).values({ userId, day: "2027-01-02", spot: 1 });
  await t.db.insert(questClaims).values({ userId, day: "2027-01-05" });
};
const codesOf = (userId: string) =>
  t.db.select().from(discountCode).where(eq(discountCode.ownerId, userId));
const quote = (userId: string | null, couponCode: string, quantity = 2) =>
  loadQuote(t.db, {
    lines: [{ variantId: 1, quantity }],
    couponCode,
    userId,
    now,
  });

beforeAll(async () => {
  t = await createTestDb();
  holder.db = t.db;
  await t.db.insert(Product).values({
    id: 1,
    slug: "sach",
    title: "Sách",
    description: "",
    price: 60000,
  });
  await t.db.insert(productVariants).values({
    id: 1,
    productId: 1,
    productType: "A",
    color: "#000000",
    stock: 50,
  });
  await t.db.insert(variantsImages).values({
    variantId: 1,
    url: "https://utfs.io/f/1.jpg",
    name: "a",
    size: 1,
    order: 0,
  });
});
afterAll(() => t.close());
beforeEach(async () => {
  now = new Date("2027-01-10T03:00:00Z");
  await t.db.delete(discountCodeOrder);
  await t.db.delete(orderProduct);
  await t.db.delete(orders);
  await t.db.delete(rewardClaims);
  await t.db.delete(discountCode);
  await t.db.delete(users);
  await t.db.update(rewardSettings).set({
    active: false,
    amount: 10000,
    minOrder: 100000,
    days: 14,
    monthlyLimit: 100,
  });
  await t.db.insert(users).values(
    ["u1", "u2", "u3"].map((id) => ({
      id,
      email: `${id}@example.com`,
      emailVerified: new Date(),
    })),
  );
});

describe("nhận mã", () => {
  test("mới phát hành thì cả hai mốc đều tắt", async () => {
    await walk("u1");
    expect(await claim()).toEqual({ error: "Quà này đang tạm dừng." });
    expect(await listRewards(t.db, "u1", now)).toEqual([]);
    expect(await codesOf("u1")).toEqual([]);
  });

  test("chưa đạt mốc thì không có mã; hạc và nhiệm vụ có thể ở hai ngày", async () => {
    await turnOn();
    expect(await claim()).toEqual({ error: "Bạn chưa đạt mốc này." });
    await t.db
      .insert(craneClaims)
      .values({ userId: "u1", day: "2027-01-02", spot: 1 });
    expect(await claim()).toMatchObject({ error: expect.any(String) });
    await t.db.insert(questClaims).values({ userId: "u1", day: "2027-01-05" });
    expect((await listRewards(t.db, "u1", now))[0]).toMatchObject({
      state: "ready",
      code: null,
    });
    expect(await claim()).toBeNull();
    const [code] = await codesOf("u1");
    expect(code).toMatchObject({
      discountType: "Fixed",
      discountAmount: 10000,
      minOrder: 100000,
      limit: 1,
      allProducts: true,
      isActive: true,
      expiresAt: new Date("2027-01-24T03:00:00Z"),
    });
    expect(code.code).toMatch(/^HAC-[2-9A-HJKMNP-Z]{8}$/);
  });

  test("đủ một bộ sưu tập: 7 món của cùng bộ", async () => {
    await turnOn({ minOrder: 200000, amount: 20000 });
    const garden = inCollection("garden").map(({ id }) => ({
      userId: "u1",
      item: id,
    }));
    await t.db
      .insert(decorationsOwned)
      .values([...garden.slice(1), { userId: "u1", item: "owl" }]);
    expect(await claim("u1", "collection")).toEqual({
      error: "Bạn chưa đạt mốc này.",
    });
    await t.db.insert(decorationsOwned).values(garden[0]);
    expect(await claim("u1", "collection")).toBeNull();
    expect((await codesOf("u1"))[0].discountAmount).toBe(20000);
  });

  test("bấm nhiều lần cùng lúc chỉ có một mã", async () => {
    await turnOn();
    await walk("u1");
    expect(await Promise.all([claim(), claim(), claim()])).toEqual([
      null,
      null,
      null,
    ]);
    expect(await claim()).toBeNull();
    expect(await codesOf("u1")).toHaveLength(1);
  });

  test("email chưa xác minh thì chưa nhận được, đăng nhập bằng Google thì được", async () => {
    await turnOn();
    await walk("u1");
    await t.db
      .update(users)
      .set({ emailVerified: null })
      .where(eq(users.id, "u1"));
    expect(await claim()).toMatchObject({
      error: expect.stringContaining("xác minh email"),
    });
    await t.db.insert(accounts).values({
      userId: "u1",
      type: "oauth",
      provider: "google",
      providerAccountId: "1",
    });
    expect(await claim()).toBeNull();
  });

  test("trần mỗi tháng theo giờ Việt Nam; hết trần vẫn giữ quyền nhận", async () => {
    await turnOn({ monthlyLimit: 1 });
    await walk("u1");
    await walk("u2");
    now = new Date("2027-01-31T16:59:00Z");
    const results = await Promise.all([claim("u1"), claim("u2")]);
    expect(results.filter((r) => r === null)).toHaveLength(1);
    expect(results.find((r) => r !== null)!.error).toContain("tháng sau");
    const late = results[0] === null ? "u2" : "u1";
    expect((await listRewards(t.db, late, now))[0].state).toBe("ready");
    now = new Date("2027-01-31T17:00:00Z");
    expect(await claim(late)).toBeNull();
  });

  test("tắt mốc sau khi phát: mã đã phát vẫn dùng được", async () => {
    await turnOn();
    await walk("u1");
    await claim();
    await t.db.update(rewardSettings).set({ active: false, amount: 50000 });
    const [reward] = await listRewards(t.db, "u1", now);
    expect(reward).toMatchObject({
      state: "got",
      code: { amount: 10000, minOrder: 100000 },
    });
    expect(await listMyCodes(t.db, "u1", now)).toHaveLength(1);
    // Fourteen days later the code ended, and there is no second one.
    now = new Date("2027-01-25T00:00:00Z");
    expect((await listRewards(t.db, "u1", now))[0]).toMatchObject({
      state: "used",
      code: null,
    });
    expect(await listMyCodes(t.db, "u1", now)).toEqual([]);
    expect(await claim()).toBeNull();
    expect(await codesOf("u1")).toHaveLength(1);
  });
});

describe("dùng mã", () => {
  let code = "";
  beforeEach(async () => {
    await turnOn();
    await walk("u1");
    await claim();
    code = (await codesOf("u1"))[0].code;
  });

  test("chỉ chủ mã dùng được; người khác thấy cùng một câu như mã không có thật", async () => {
    expect(await quote("u1", code)).toMatchObject({
      discount: 10000,
      total: 110000,
      couponError: null,
    });
    expect((await quote("u1", ` ${code.toLowerCase()} `)).discount).toBe(10000);
    const unknown = await quote("u2", "KHONG-CO");
    for (const other of ["u2", null]) {
      expect(await quote(other, code)).toEqual(unknown);
    }
    expect(unknown.couponError).toBeTruthy();
  });

  test("mã của người khác không che mã chung viết gần giống", async () => {
    await t.db.insert(discountCode).values({
      code: code.toLowerCase(),
      discountType: "Fixed",
      discountAmount: 5000,
      allProducts: true,
    });
    expect((await quote("u2", code)).discount).toBe(5000);
    expect((await quote("u1", code)).discount).toBe(10000);
  });

  test("chưa đủ đơn tối thiểu thì không giảm và nói rõ mức cần", async () => {
    const small = await quote("u1", code, 1);
    expect(small).toMatchObject({
      discount: 0,
      total: 60000,
      coupon: null,
      canCheckout: true,
    });
    expect(small.couponError).toMatch(/đơn từ 100\.000/);
  });

  test("đặt đơn: người khác bị từ chối, chủ mã dùng một lần, hủy đơn thì mã trở lại", async () => {
    const stripe = fakeStripe();
    const d = { ...deps(), stripe };
    const place = (userId: string, expectedTotal: number) =>
      placeOrder(d, {
        userId,
        couponCode: code,
        expectedTotal,
        lines: [{ variantId: 1, quantity: 2 }],
        shipping: { name: "An", phone: "0900000000", address: "1 Lê Lợi" },
      });
    expect(await place("u2", 110000)).toMatchObject({ ok: false });
    const placed = await place("u1", 110000);
    expect(placed).toMatchObject({ ok: true, amount: 110000 });
    // Not paid yet: the code still belongs to the customer, for this order.
    const { orderId } = placed as { orderId: number };
    expect((await listMyCodes(t.db, "u1", now)).map((c) => c.code)).toEqual([
      code,
    ]);
    expect((await listRewards(t.db, "u1", now))[0].state).toBe("got");
    await t.db
      .update(orders)
      .set({ status: "paid" })
      .where(eq(orders.id, orderId));
    expect(await listMyCodes(t.db, "u1", now)).toEqual([]);
    expect((await listRewards(t.db, "u1", now))[0].state).toBe("used");
    await t.db
      .update(orders)
      .set({ status: "awaiting_payment" })
      .where(eq(orders.id, orderId));
    await releaseOrder(d, (placed as { orderId: number }).orderId, "cancelled");
    expect((await listMyCodes(t.db, "u1", now)).map((c) => c.code)).toEqual([
      code,
    ]);
  });

  test("mã riêng không hiện trên trang sản phẩm và không nằm trong danh sách mã chung", async () => {
    await t.db.insert(discountCode).values({
      code: "CHUNG",
      discountType: "Fixed",
      discountAmount: 1000,
      allProducts: true,
    });
    const product = (await getProductBySlug(t.db, "sach"))!;
    expect(product.coupons.map((c) => c.code)).toEqual(["CHUNG"]);
    auth.mockResolvedValue({ user: { id: "ad", role: "admin" } });
    const { default: Coupons } = await import("@/app/dashboard/coupon/page");
    const { expiredCode, unExpiredCode } = (await Coupons()).props;
    expect([...expiredCode, ...unExpiredCode].map((c: any) => c.code)).toEqual([
      "CHUNG",
    ]);
  });

  test("xóa khách thì mã của khách cũng mất, không thành mã chung", async () => {
    await t.db.delete(users).where(eq(users.id, "u1"));
    expect(await t.db.select().from(discountCode)).toEqual([]);
  });

  test("trang thanh toán có nút dùng mã của khách", async () => {
    const codes = await listMyCodes(t.db, "u1", now);
    const html = renderToStaticMarkup(
      createElement(OrderSummary, {
        quote: null,
        loading: true,
        failed: false,
        retry: () => {},
        coupon: "",
        codes,
        onCoupon: () => {},
      }),
    );
    expect(html).toContain(`aria-label="Dùng mã ${code}"`);
    expect(html).toContain("100.000");
  });

  test("thống kê đếm mã đã phát và đã dùng", async () => {
    await t.db
      .update(discountCode)
      .set({ uses: 1 })
      .where(isNotNull(discountCode.ownerId));
    expect((await readRewardReport(t.db, now))[0]).toMatchObject({
      month: 1,
      total: 1,
      used: 1,
    });
    now = new Date("2027-02-10T00:00:00Z");
    expect((await readRewardReport(t.db, now))[0]).toMatchObject({
      month: 0,
      total: 1,
      used: 1,
    });
  });
});

test("mã thường không có đơn tối thiểu vẫn tính như cũ", () => {
  const coupon = {
    id: "a",
    code: "A",
    type: "Fixed" as const,
    amount: 1000,
    allProducts: true,
    productIds: [],
  };
  const variant = {
    variantId: 1,
    productId: 1,
    title: "Sách",
    variantName: "A",
    image: null,
    color: "",
    price: 20000,
    stock: 5,
    hidden: false,
  };
  const lines = [{ variantId: 1, quantity: 1 }];
  for (const minOrder of [undefined, null]) {
    expect(
      computeQuote({
        lines,
        variants: [variant],
        coupon: { ...coupon, minOrder },
      }).discount,
    ).toBe(1000);
  }
  expect(
    computeQuote({
      lines,
      variants: [variant],
      coupon: { ...coupon, minOrder: 20000 },
    }).discount,
  ).toBe(1000);
  expect(
    computeQuote({
      lines,
      variants: [variant],
      coupon: { ...coupon, minOrder: 20001 },
    }).discount,
  ).toBe(0);
});

test("admin thấy từng mã đã phát và tắt được mã đó", async () => {
  await turnOn();
  await walk("u1");
  await claim();
  const [issued] = await listIssuedCodes(t.db);
  expect(issued).toMatchObject({
    email: "u1@example.com",
    milestone: "first-trip",
    isActive: true,
    used: false,
  });
  auth.mockResolvedValue({ user: { id: "ad", role: "admin" } });
  const { toggleActiveCode } =
    await import("@/server/actions/toggle-active-code");
  await toggleActiveCode({ id: issued.id, status: true });
  expect((await listIssuedCodes(t.db))[0].isActive).toBe(false);
  expect(await listMyCodes(t.db, "u1", now)).toEqual([]);
  expect((await quote("u1", issued.code)).discount).toBe(0);
});

describe("cài đặt của admin", () => {
  const save = async (extra: object = {}) =>
    (await import("@/server/actions/save-reward-setting")).saveRewardSetting({
      milestone: "first-trip",
      active: true,
      amount: 15000,
      minOrder: 90000,
      days: 7,
      monthlyLimit: 20,
      ...extra,
    });
  const first = () =>
    t.db
      .select()
      .from(rewardSettings)
      .where(and(eq(rewardSettings.milestone, "first-trip")));

  test("chỉ admin lưu được", async () => {
    auth.mockResolvedValue({ user: { id: "u1", role: "user" } });
    expect((await save())?.serverError).toBeTruthy();
    expect((await first())[0].active).toBe(false);
    auth.mockResolvedValue({ user: { id: "ad", role: "admin" } });
    expect((await save())?.data?.success).toContain("Chuyến dạo phố đầu tiên");
    expect((await first())[0]).toMatchObject({
      active: true,
      amount: 15000,
      minOrder: 90000,
      days: 7,
      monthlyLimit: 20,
    });
  });

  test("số sai bị từ chối: đơn sau giảm phải còn từ 15.000 ₫", async () => {
    auth.mockResolvedValue({ user: { id: "ad", role: "admin" } });
    for (const bad of [
      { minOrder: 29999 },
      { amount: 0 },
      { amount: "x" },
      { days: 0 },
      { days: 1.5 },
      { monthlyLimit: 0 },
      { milestone: "khac" },
    ]) {
      expect(
        (await save(bad))?.validationErrors,
        JSON.stringify(bad),
      ).toBeDefined();
    }
    await expect(
      t.db
        .update(rewardSettings)
        .set({ amount: 99000, minOrder: 100000 })
        .then((x) => x),
    ).rejects.toThrow();
  });
});

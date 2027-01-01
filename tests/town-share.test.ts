import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { EMPTY_LAYOUT, firstPlace } from "@/lib/town/home";
import { isCover, PRODUCT_KINDS } from "@/lib/town/product-look";
import { shownThings } from "@/lib/town/show";
import {
  category,
  decorationsOwned,
  orderProduct,
  orders,
  Product,
  productVariants,
  townProfiles,
  users,
} from "@/server/schema";
import { readSharedRoom, setShare } from "@/server/town/share";
import { createTestDb } from "./helpers/db";

const holder = vi.hoisted(() => ({ db: {} as unknown }));
vi.mock("@/server", () => ({
  get db() {
    return holder.db;
  },
}));
vi.mock("next/navigation", async (actual) => ({
  ...(await actual<object>()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

let t: Awaited<ReturnType<typeof createTestDb>>;
const share = (on: boolean, showName = false, showBought = false) =>
  setShare(t.db, "u1", { on, showName, showBought });
const code = async () =>
  (
    await t.db.select().from(townProfiles).where(eq(townProfiles.userId, "u1"))
  )[0].shareCode;

beforeAll(async () => {
  t = await createTestDb();
  holder.db = t.db;
  await t.db.insert(users).values([
    { id: "u1", email: "bi-mat@example.com", name: "Lan Anh" },
    { id: "u2", email: "u2@example.com", name: "Người khác" },
  ]);
  await t.db
    .insert(category)
    .values({ id: 1, name: "Sách", slug: "sach", color: "sky" });
  await t.db.insert(Product).values(
    [71, 72].map((id) => ({
      id,
      slug: `p${id}`,
      title: `Sách số ${id}`,
      description: "",
      price: 123456,
      categoryId: 1,
    })),
  );
  await t.db.insert(productVariants).values(
    [71, 72].map((id) => ({
      id,
      productId: id,
      productType: "A",
      color: "#000000",
    })),
  );
  await t.db.insert(orders).values({
    id: 9876,
    userId: "u1",
    status: "paid",
    total: 246912,
    address: "12 Hàng Bài",
    phone: "0900000000",
    created: new Date("2026-11-20T00:00:00Z"),
  });
  await t.db.insert(orderProduct).values(
    [71, 72].map((id) => ({
      orderId: 9876,
      productId: id,
      productVariantId: id,
      quantity: 1,
      unitPrice: 123456,
    })),
  );
});
afterAll(() => t.close());
beforeEach(async () => {
  await t.db.delete(townProfiles);
  await t.db.delete(decorationsOwned);
  await t.db.insert(decorationsOwned).values({ userId: "u1", item: "cactus" });
  await t.db.insert(townProfiles).values([
    {
      userId: "u1",
      cranes: 77,
      layout: { ...firstPlace(EMPTY_LAYOUT, "cactus"), hidden: [72] },
    },
    { userId: "u2" },
  ]);
});

test("phòng riêng tư không có link; mã sai hoặc lạ thì không có phòng", async () => {
  expect(await code()).toBeNull();
  for (const bad of [
    "",
    "null",
    "abcdefghijklmnop",
    "' or 1=1 --",
    "x".repeat(500),
  ]) {
    expect(await readSharedRoom(t.db, bad)).toBeNull();
  }
});

test("mặc định chỉ có đồ trang trí: không tên, không hàng đã mua, không gì khác", async () => {
  await share(true);
  const room = (await readSharedRoom(t.db, (await code())!))!;
  expect(room).toEqual({
    name: null,
    look: { character: "person", outfit: "blue" },
    layout: {
      paint: null,
      wall: [],
      floor: [expect.objectContaining({ id: "cactus" })],
    },
    shown: { books: [], things: [] },
  });
});

test("khi bật thì có tên và hàng đã mua, trừ món đã ẩn; không có gì của đơn hàng", async () => {
  await share(true, true, true);
  const room = (await readSharedRoom(t.db, (await code())!))!;
  expect(room.name).toBe("Lan Anh");
  expect(room.shown).toEqual({
    books: [
      {
        title: "Sách số 71",
        image: null,
        look: { kind: "book", motif: null, colors: ["#000000"] },
      },
    ],
    things: [],
  });
  const text = JSON.stringify(room);
  for (const secret of [
    "example.com",
    "123456",
    "246912",
    "9876",
    "2026",
    "Hàng Bài",
    "0900",
    "u1",
    "72",
    "77",
    "productId",
    "hidden",
  ]) {
    expect(text, secret).not.toContain(secret);
  }
});

test("đổi lựa chọn giữ link cũ; tắt thì link hết tác dụng; bật lại có link mới", async () => {
  await share(true);
  const first = (await code())!;
  expect(first).toMatch(/^[\w-]{16}$/);
  await share(true, true);
  expect(await code()).toBe(first);
  await share(false);
  expect(await readSharedRoom(t.db, first)).toBeNull();
  await share(true);
  expect(await code()).not.toBe(first);
  expect(await readSharedRoom(t.db, first)).toBeNull();
});

test("trang phòng không cho lập chỉ mục, đọc lại mỗi lần, link sai thì 404", async () => {
  const page = await import("@/app/rooms/[code]/page");
  expect(page.dynamic).toBe("force-dynamic");
  expect(page.metadata.robots).toMatchObject({ index: false });
  await expect(
    page.default({ params: { code: "abcdefghijklmnop" } }),
  ).rejects.toThrow("NOT_FOUND");
});

test("kệ có tối đa 24 sách, bàn có tối đa 6 món, mới nhất trước", () => {
  const bought = Array.from({ length: 80 }, (_, i) => ({
    productId: i + 1,
    title: `Món ${i + 1}`,
    image: null,
    look: {
      kind: i % 2 ? ("parcel" as const) : ("book" as const),
      motif: null,
      colors: ["#000000"],
    },
  }));
  const { books, things } = shownThings(bought, [1]);
  expect(books).toHaveLength(24);
  expect(things).toHaveLength(6);
  expect(books[0].title).toBe("Món 3");
});

test("sách và sổ đứng trên kệ, món khác nằm trên bàn", () => {
  expect(PRODUCT_KINDS.filter(isCover)).toEqual([
    "book",
    "exercise-book",
    "spiral-notebook",
    "leather-notebook",
    "binder",
  ]);
  for (const kind of PRODUCT_KINDS) {
    const look = { kind, motif: null, colors: ["#000000"] };
    const { books, things } = shownThings(
      [{ productId: 1, title: "Món", image: null, look }],
      [],
    );
    expect([books.length, things.length], kind).toEqual(
      isCover(kind) ? [1, 0] : [0, 1],
    );
  }
});
